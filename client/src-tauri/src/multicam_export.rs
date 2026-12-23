//! Bound the number of FFmpeg inputs to the number of synchronized recordings.
//! Each input supplies only its selected frame ranges, in timeline PTS order.
use super::{ExportConfig, VideoSource};

pub(super) struct GraphFile(pub(super) std::path::PathBuf);
impl Drop for GraphFile {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
}

pub(super) struct Camera {
    source: usize,
    offset: f64,
    ranges: Vec<(i64, i64)>,
}

// Keep expression nesting logarithmic even for a camera with thousands of cuts.
fn selection(ranges: &[(i64, i64)]) -> String {
    match ranges {
        [] => "0".into(),
        [(a, b)] => format!("between(n,{a},{})", b - 1),
        _ => {
            let (left, right) = ranges.split_at(ranges.len() / 2);
            format!(
                "if(lt(n,{}),{},{})",
                right[0].0,
                selection(left),
                selection(right)
            )
        }
    }
}

pub(super) fn compact(config: &mut ExportConfig) -> Option<Vec<Camera>> {
    let fps = config.fps;
    if !config.multicam
        || config.video_sources.len() <= 16
        || config.scene_frame_pattern.is_some()
        || config.transitions.as_ref().is_some_and(|v| !v.is_empty())
        || fps <= 0
        || 48000 % fps != 0
    {
        return None;
    }
    let mut cameras: Vec<Camera> = Vec::new();
    let mut end = 0.;
    let boundary = |t: f64| (t * fps as f64 - 1e-7).ceil() as i64;
    for (i, shot) in config.video_sources.iter().enumerate() {
        let offset = shot.trim_start.unwrap_or_default() - shot.start_time;
        if (shot.start_time - end).abs() > 1e-6
            || offset < -1e-6
            || shot.is_image.unwrap_or(false)
            || shot.speed.unwrap_or(1.) != 1.
            || shot.is_reversed.unwrap_or(false)
            || shot.keyframes.as_ref().is_some_and(|k| !k.is_empty())
            || shot.effects.as_ref().is_some_and(|e| !e.is_empty())
        {
            return None;
        }
        let range = (boundary(shot.start_time), boundary(shot.end_time));
        end = shot.end_time;
        if range.0 >= range.1 {
            continue;
        }
        if let Some(cam) = cameras.iter_mut().find(|c| {
            let other = &config.video_sources[c.source];
            other.source_path == shot.source_path
                && (c.offset - offset).abs() < 1e-6
                && other.is_muted == shot.is_muted
                && other.volume == shot.volume
                && other.pan == shot.pan
        }) {
            cam.ranges.push(range);
        } else {
            if cameras.len() == 16 {
                return None;
            }
            cameras.push(Camera {
                source: i,
                offset: offset.max(0.),
                ranges: vec![range],
            });
        }
    }
    if cameras.len() < 2 || (config.total_duration - end).abs() > 1e-6 {
        return None;
    }
    let mut shots = std::mem::take(&mut config.video_sources)
        .into_iter()
        .map(Some)
        .collect::<Vec<_>>();
    for camera in &cameras {
        let mut source = shots[camera.source].take().unwrap();
        source.start_time = 0.;
        source.end_time = end;
        source.trim_start = Some(camera.offset);
        config.video_sources.push(source);
    }
    Some(cameras)
}

pub(super) fn filters(
    config: &ExportConfig,
    cameras: &[Camera],
    audio: &[bool],
    filters: &mut Vec<String>,
    transform: fn(&VideoSource, i32, i32, bool) -> String,
) {
    let fps = config.fps;
    let duration = config.total_duration;
    let mut video = String::new();
    let mut mix = String::new();
    let mut count = 0;
    for (i, cam) in cameras.iter().enumerate() {
        let src = &config.video_sources[i];
        let trim = src.trim_start.unwrap_or_default();
        let chosen = selection(&cam.ranges);
        let scale = transform(src, config.width, config.height, false);
        filters.push(format!("[{i}:v]trim=start={trim}:duration={duration},setpts=PTS-STARTPTS,fps={fps},select='{chosen}',{scale},setsar=1,format=yuv420p[angle{i}]"));
        video.push_str(&format!("[angle{i}]"));
        if audio[i] && config.include_audio {
            let volume = src.volume.unwrap_or(1.);
            let samples = 48000 / fps;
            filters.push(format!("[{i}:a]atrim=start={trim}:duration={duration},asetpts=PTS-STARTPTS,aresample=48000,asetnsamples=n={samples}:p=0,volume='{volume}*({chosen})':eval=frame[mic{i}]"));
            mix.push_str(&format!("[mic{i}]"));
            count += 1;
        }
    }
    filters.push(format!(
        "{video}interleave=nb_inputs={}:duration=longest,settb=1/{fps},setpts=N[v]",
        cameras.len()
    ));
    filters.push(if count == 0 {
        format!("anullsrc=r=48000:cl=stereo,atrim=duration={duration}[va]")
    } else {
        super::amix_longest_filter(&mix, count, "[va]")
    });
}
