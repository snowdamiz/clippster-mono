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

fn mosaic_args(angles: &[Angle], duration: f64, fps: f64) -> Result<Vec<String>, String> {
    if !(1.0..=240.0).contains(&fps) {
        return Err("Invalid mosaic frame rate".into());
    }
    if !(2..=16).contains(&angles.len()) || !duration.is_finite() || duration <= 0.0 {
        return Err("Invalid camera count or duration".into());
    }
    let cols = (angles.len() as f64).sqrt().ceil() as usize;
    let (w, h) = (1920 / cols / 2 * 2, 1080 / cols / 2 * 2);
    let mut args = vec![
        "-nostdin".into(),
        "-v".into(),
        "error".into(),
        "-filter_complex_threads".into(),
        "2".into(),
    ];
    let mut graph = String::new();
    let mut inputs = String::new();
    let mut layout = Vec::new();
    for (i, a) in angles.iter().enumerate() {
        if !a.start.is_finite() || a.start < 0.0 {
            return Err("Invalid source offset".into());
        }
        args.extend([
            "-threads".into(),
            "1".into(),
            "-ss".into(),
            a.start.to_string(),
            "-i".into(),
            a.path.clone(),
        ]);
        graph.push_str(&format!("[{i}:v:0]setpts=PTS-STARTPTS,fps={fps},scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[v{i}];"));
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
        "libx264".into(),
        "-threads".into(),
        "2".into(),
        "-preset".into(),
        "veryfast".into(),
        "-crf".into(),
        "24".into(),
        "-g".into(),
        fps.round().to_string(),
        "-movflags".into(),
        "+faststart".into(),
    ]);
    Ok(args)
}

static MOSAIC_SLOT: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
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
    let mut args = mosaic_args(&angles, duration, fps)?;
    let mut key = std::collections::hash_map::DefaultHasher::new();
    args.hash(&mut key);
    for a in &angles {
        let path = Path::new(&a.path);
        if !path.is_absolute() || !path.is_file() {
            return Err("Camera file unavailable".into());
        }
        let meta = path.metadata().map_err(|e| e.to_string())?;
        meta.len().hash(&mut key);
        meta.modified().ok().hash(&mut key);
    }
    let dir = crate::storage::init_storage_dirs()?.temp.join("proxies");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let target = dir.join(format!("multicam-{:x}.mp4", key.finish()));
    if !target.is_file() {
        let tmp = dir.join(format!("multicam-{}.mp4", uuid::Uuid::new_v4()));
        args.push(tmp.to_string_lossy().into_owned());
        let (tx, rx) = tokio::sync::oneshot::channel();
        JOBS.lock().unwrap().insert(job_id.clone(), tx);
        let build = async {
            let _slot = MOSAIC_SLOT.lock().await;
            if target.is_file() {
                return Ok(());
            }
            let out = crate::ffmpeg_sidecar::ffmpeg_command(&app, true)?
                .args(&args)
                .output()
                .await
                .map_err(|e| e.to_string())?;
            if !out.status.success() {
                return Err(String::from_utf8_lossy(&out.stderr)
                    .chars()
                    .take(500)
                    .collect());
            }
            std::fs::rename(&tmp, &target).map_err(|e| e.to_string())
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
    fn validates_grid_and_offsets() {
        for n in 1..=17 {
            let angles: Vec<_> = (0..n)
                .map(|i| Angle {
                    start: i as f64 / 10.,
                    path: format!("angle {i}.mp4"),
                })
                .collect();
            let args = mosaic_args(&angles, 1., 30.);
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
