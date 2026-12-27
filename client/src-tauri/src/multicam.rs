use serde::Deserialize;
use std::{
    hash::{Hash, Hasher},
    path::Path,
};

#[derive(Deserialize)]
pub struct Angle {
    path: String,
    start: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Engine {
    Nvidia,
    Amd(u8),
    Intel,
    Cpu,
}

#[derive(Clone, Copy, Debug)]
struct Decode {
    codec: &'static str,
    width: u64,
    height: u64,
}

impl Decode {
    fn from_probe(data: &serde_json::Value) -> Option<Self> {
        let s = &data["streams"][0];
        if !s["side_data_list"].is_null() || s["pix_fmt"] != "yuv420p" {
            return None;
        }
        let codec = match s["codec_name"].as_str()? {
            "h264" => "h264_cuvid",
            "hevc" => "hevc_cuvid",
            "av1" => "av1_cuvid",
            "vp9" => "vp9_cuvid",
            _ => return None,
        };
        let (width, height) = (s["width"].as_u64()?, s["height"].as_u64()?);
        (width > 0 && height > 0).then_some(Self {
            codec,
            width,
            height,
        })
    }

    fn matches_tile(self, w: usize, h: usize) -> bool {
        // CUVID can crash on narrow, letterboxed resize targets. Let the
        // standard CUDA decoder and pad filter handle mismatched shapes.
        let ideal_width = self.width as f64 * h as f64 / self.height as f64;
        self.height >= h as u64 && (ideal_width - w as f64).abs() <= 1.
    }
}

fn mosaic_args(
    angles: &[Angle],
    duration: f64,
    fps: f64,
    engine: Engine,
    hints: &[Option<Decode>],
) -> Result<Vec<String>, String> {
    if !(1.0..=240.0).contains(&fps) {
        return Err("Invalid mosaic frame rate".into());
    }
    if !(2..=16).contains(&angles.len()) || !duration.is_finite() || duration <= 0.0 {
        return Err("Invalid camera count or duration".into());
    }
    let cols = (angles.len() as f64).sqrt().ceil() as usize;
    let (w, h) = (1280 / cols / 2 * 2, 720 / cols / 2 * 2);
    let mut args = vec![
        "-nostdin".into(),
        "-v".into(),
        "error".into(),
        "-filter_complex_threads".into(),
        "2".into(),
    ];
    let (device, accel, format, encoder): (String, &str, &str, &[&str]) = match engine {
        Engine::Nvidia => (
            "cuda=video:0".into(),
            "cuda",
            "nv12",
            &["h264_nvenc", "-preset", "p1", "-b:v", "6M", "-bf", "0"],
        ),
        Engine::Amd(index) => (
            format!("d3d11va=video:{index}"),
            "d3d11va",
            "nv12",
            &["h264_amf", "-quality", "speed", "-b:v", "6M"],
        ),
        Engine::Intel => (
            "qsv=video:hw".into(),
            "qsv",
            "qsv",
            &["h264_qsv", "-preset", "veryfast", "-b:v", "6M", "-bf", "0"],
        ),
        Engine::Cpu => (
            String::new(),
            "",
            "",
            &["libx264", "-preset", "ultrafast", "-crf", "24"],
        ),
    };
    if !device.is_empty() {
        args.extend(["-init_hw_device".into(), device]);
    }
    let download = if engine == Engine::Intel {
        "hwdownload,format=nv12,"
    } else {
        ""
    };
    let resize=format!("{download}scale={w}:{h}:flags=fast_bilinear:force_original_aspect_ratio=decrease:force_divisible_by=2");
    let mut graph = String::new();
    let mut inputs = String::new();
    let mut layout = Vec::new();
    for (i, a) in angles.iter().enumerate() {
        if !a.start.is_finite() || a.start < 0.0 {
            return Err("Invalid source offset".into());
        }
        // NVDEC can downsample before transfer, avoiding 16 full-size GPU readbacks.
        if engine == Engine::Nvidia {
            if let Some(hint) = hints
                .get(i)
                .copied()
                .flatten()
                .filter(|d| d.matches_tile(w, h))
            {
                args.extend([
                    "-c:v".into(),
                    hint.codec.into(),
                    "-resize".into(),
                    format!("{w}x{h}"),
                ]);
            }
        }
        if engine != Engine::Cpu {
            args.extend(
                [
                    "-hwaccel",
                    accel,
                    "-hwaccel_device",
                    "video",
                    "-hwaccel_output_format",
                    format,
                ]
                .map(String::from),
            );
        }
        args.extend([
            "-threads".into(),
            "1".into(),
            "-ss".into(),
            a.start.to_string(),
            "-i".into(),
            a.path.clone(),
        ]);
        graph.push_str(&format!("[{i}:v:0]setpts=PTS-STARTPTS,fps={fps},{resize},pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[v{i}];"));
        inputs.push_str(&format!("[v{i}]"));
        layout.push(format!("{}_{}", i % cols * w, i / cols * h));
    }
    graph.push_str(&format!(
        "{inputs}xstack=inputs={}:layout={}:fill=black:shortest=1[out]",
        angles.len(),
        layout.join("|")
    ));
    args.extend([
        "-filter_complex".into(),
        graph,
        "-map".into(),
        "[out]".into(),
        "-t".into(),
        duration.to_string(),
        "-an".into(),
        "-c:v".into(),
    ]);
    args.extend(encoder.iter().map(|s| s.to_string()));
    args.extend([
        "-threads".into(),
        "2".into(),
        "-g".into(),
        fps.round().to_string(),
        "-movflags".into(),
        "+faststart".into(),
    ]);
    Ok(args)
}

// Keep one active camera set. A seek changes the segment key but preserves decoder setup.
struct Session {
    sources: u64,
    engines: Vec<Engine>,
    hints: Vec<Option<Decode>>,
    slow: Vec<(Engine, f64)>,
    compared: bool,
}

impl Session {
    // Measure only work the editor actually requested. Leave the software
    // fallback last and try another device if prefetch cannot keep up.
    fn record(&mut self, duration: f64, elapsed: f64) {
        if self.compared || duration < 5.0 {
            return;
        }
        if self.engines[0] != Engine::Cpu {
            if elapsed >= duration {
                self.slow.push((self.engines.remove(0), elapsed / duration));
            }
        } else if !self.slow.is_empty() {
            self.slow.sort_by(|a, b| a.1.total_cmp(&b.1));
            let (best, cost) = self.slow[0];
            if cost < elapsed / duration {
                self.engines.insert(0, best);
            }
            self.slow.clear();
            self.compared = true;
        }
    }

    async fn new(app: &tauri::AppHandle, sources: u64, angles: &[Angle]) -> Self {
        let mut engines = vec![];
        if cfg!(any(target_os = "windows", target_os = "linux")) {
            engines.push(Engine::Nvidia);
            engines.push(Engine::Intel);
            if cfg!(target_os = "windows") {
                engines.extend([Engine::Amd(0), Engine::Amd(1)]);
            }
        }
        engines.push(Engine::Cpu);
        let mut hints = Vec::new();
        if engines.contains(&Engine::Nvidia) {
            for angle in angles {
                let probe = crate::ffmpeg_sidecar::run_ffprobe(
                    app,
                    &[
                        "-v",
                        "error",
                        "-select_streams",
                        "v:0",
                        "-show_entries",
                        "stream=codec_name,width,height,pix_fmt:stream_side_data=rotation",
                        "-of",
                        "json",
                        &angle.path,
                    ],
                )
                .await;
                hints.push(
                    probe
                        .ok()
                        .and_then(|p| serde_json::from_slice(&p.stdout).ok())
                        .and_then(|data| Decode::from_probe(&data)),
                );
            }
        }
        Self {
            sources,
            engines,
            hints,
            slow: Vec::new(),
            compared: false,
        }
    }
}

static MOSAIC_SLOT: tokio::sync::Mutex<Option<Session>> = tokio::sync::Mutex::const_new(None);
static JOBS: std::sync::LazyLock<
    std::sync::Mutex<std::collections::HashMap<String, tokio::sync::oneshot::Sender<()>>>,
> = std::sync::LazyLock::new(Default::default);

#[tauri::command]
pub fn cancel_multicam_proxy(job_id: String) {
    if let Some(tx) = JOBS.lock().unwrap().remove(&job_id) {
        let _ = tx.send(());
    }
}

#[tauri::command]
pub async fn generate_multicam_proxy(
    app: tauri::AppHandle,
    job_id: String,
    angles: Vec<Angle>,
    duration: f64,
    fps: f64,
) -> Result<String, String> {
    let args = mosaic_args(&angles, duration, fps, Engine::Cpu, &[])?;
    let mut key = std::collections::hash_map::DefaultHasher::new();
    "multicam-v2".hash(&mut key);
    for a in &angles {
        a.path.hash(&mut key);
        let path = Path::new(&a.path);
        if !path.is_absolute() || !path.is_file() {
            return Err("Camera file unavailable".into());
        }
        let meta = path.metadata().map_err(|e| e.to_string())?;
        meta.len().hash(&mut key);
        meta.modified().ok().hash(&mut key);
    }
    let sources = key.finish();
    args.hash(&mut key);
    let dir = crate::storage::init_storage_dirs()?.temp.join("proxies");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let target = dir.join(format!("multicam-{:x}.mp4", key.finish()));
    if !target.is_file() {
        let tmp = dir.join(format!("multicam-{}.mp4", uuid::Uuid::new_v4()));
        let (tx, rx) = tokio::sync::oneshot::channel();
        JOBS.lock().unwrap().insert(job_id.clone(), tx);
        let build = async {
            let mut slot = MOSAIC_SLOT.lock().await;
            if target.is_file() {
                return Ok(());
            }
            if slot.as_ref().map(|s| s.sources) != Some(sources) {
                *slot = Some(Session::new(&app, sources, &angles).await);
            }
            let session = slot.as_mut().unwrap();
            loop {
                let engine = session.engines[0];
                let args = mosaic_args(&angles, duration, fps, engine, &session.hints)?;
                let started = std::time::Instant::now();
                let render = crate::ffmpeg_sidecar::ffmpeg_command(&app, true)?
                    .args(args)
                    .args(["-y", "-progress", "pipe:1"])
                    .arg(&tmp)
                    .output();
                let result = if engine == Engine::Cpu {
                    Some(render.await)
                } else {
                    tokio::time::timeout(std::time::Duration::from_secs(15), render)
                        .await
                        .ok()
                };
                let error = match result {
                    None => "Hardware preview timed out".to_string(),
                    Some(Err(e)) => return Err(e.to_string()),
                    Some(Ok(out)) => {
                        let frames = rendered_frames(&out.stdout);
                        if out.status.success()
                            && frames > 0
                            && frames + 1 >= (duration * fps).round() as usize
                        {
                            session.record(duration, started.elapsed().as_secs_f64());
                            return std::fs::rename(&tmp, &target).map_err(|e| e.to_string());
                        }
                        format!(
                            "Preview produced {frames} frames. {}",
                            String::from_utf8_lossy(&out.stderr)
                                .chars()
                                .take(350)
                                .collect::<String>()
                        )
                    }
                };
                if engine == Engine::Cpu {
                    return Err(error);
                }
                eprintln!("Multicam {engine:?} unavailable: {error}");
                session.engines.remove(0);
            }
        };
        let result = tokio::select! {
            biased;
            _ = rx => Err("Preview cancelled".into()),
            result = build => result,
        };
        JOBS.lock().unwrap().remove(&job_id);
        if result.is_err() {
            let _ = std::fs::remove_file(&tmp);
            result?;
        }
    }
    Ok(target.to_string_lossy().into_owned())
}

fn rendered_frames(progress: &[u8]) -> usize {
    String::from_utf8_lossy(progress)
        .lines()
        .filter_map(|s| s.strip_prefix("frame=")?.trim().parse::<usize>().ok())
        .max()
        .unwrap_or(0)
}

#[tauri::command]
pub async fn multicam_timecode(
    app: tauri::AppHandle,
    path: String,
) -> Result<(String, String), String> {
    if !Path::new(&path).is_absolute() || !Path::new(&path).is_file() {
        return Err("Camera file unavailable".into());
    }
    let probe = crate::ffmpeg_sidecar::run_ffprobe(
        &app,
        &[
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=r_frame_rate:stream_tags=timecode:format_tags=timecode",
            "-of",
            "json",
            &path,
        ],
    )
    .await?;
    let data: serde_json::Value =
        serde_json::from_slice(&probe.stdout).map_err(|e| e.to_string())?;
    let stream = &data["streams"][0];
    let tc = stream["tags"]["timecode"]
        .as_str()
        .or_else(|| data["format"]["tags"]["timecode"].as_str())
        .ok_or("No embedded timecode")?;
    Ok((
        tc.into(),
        stream["r_frame_rate"]
            .as_str()
            .ok_or("No frame rate")?
            .into(),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn uses_actual_sections_to_select_faster_renderer() {
        let mut session = Session {
            sources: 0,
            engines: vec![Engine::Nvidia, Engine::Intel, Engine::Cpu],
            hints: vec![],
            slow: vec![],
            compared: false,
        };
        session.record(6., 2.);
        assert_eq!(session.engines[0], Engine::Nvidia);
        session.record(6., 9.);
        assert_eq!(session.engines[0], Engine::Intel);
        session.record(6., 7.);
        session.record(6., 10.);
        session.record(6., 7.);
        assert_eq!(session.engines, [Engine::Intel, Engine::Cpu]);
        assert_eq!(rendered_frames(b"frame=12\nframe=180\r\nprogress=end"), 180);
        assert_eq!(rendered_frames(b"progress=end"), 0);
    }
    #[test]
    fn decoder_resize_preserves_picture_shape() {
        let mut probe = serde_json::json!({"streams":[{"width":1080,"height":1920,"codec_name":"h264","pix_fmt":"yuv420p"}]});
        let hint = Decode::from_probe(&probe).unwrap();
        assert!(!hint.matches_tile(320, 180));
        assert!(!hint.matches_tile(426, 240));
        probe["streams"][0]["side_data_list"] = serde_json::json!([{"rotation":90}]);
        assert!(Decode::from_probe(&probe).is_none());
    }

    #[test]
    fn hardware_inputs_share_one_device_and_preserve_offsets() {
        let angles: Vec<_> = (0..16)
            .map(|i| Angle {
                path: format!("cam {i}.mp4"),
                start: 8100. + i as f64,
            })
            .collect();
        let hints = [Some(Decode {
            width: 1920,
            height: 1080,
            codec: "h264_cuvid",
        }); 16];
        for (engine, encoder) in [
            (Engine::Nvidia, "h264_nvenc"),
            (Engine::Intel, "h264_qsv"),
            (Engine::Amd(1), "h264_amf"),
        ] {
            let args = mosaic_args(&angles, 6., 30., engine, &hints).unwrap();
            assert_eq!(args.iter().filter(|a| *a == "-init_hw_device").count(), 1);
            assert_eq!(args.iter().filter(|a| *a == "-hwaccel_device").count(), 16);
            assert!(args.iter().any(|a| a == encoder));
            assert_eq!(
                args.iter().filter(|a| *a == "320x180").count(),
                if engine == Engine::Nvidia { 16 } else { 0 }
            );
            for angle in &angles {
                assert!(args.windows(4).any(|a| a[0] == "-ss"
                    && a[1] == angle.start.to_string()
                    && a[2] == "-i"
                    && a[3] == angle.path));
            }
        }
    }
    #[test]
    fn validates_grid_and_offsets() {
        for n in 1..=17 {
            let angles: Vec<_> = (0..n)
                .map(|i| Angle {
                    start: i as f64 / 10.,
                    path: format!("angle {i}.mp4"),
                })
                .collect();
            let args = mosaic_args(&angles, 1., 30., Engine::Cpu, &[]);
            if n == 1 || n == 17 {
                assert!(args.is_err());
                continue;
            }
            let args = args.unwrap();
            assert!(args.iter().any(|arg| arg.contains("fps=30,")));
            assert_eq!(args.iter().filter(|a| *a == "-i").count(), n);
            assert!(args
                .iter()
                .any(|arg| arg.contains(&format!("xstack=inputs={n}:"))));
        }
    }
}
