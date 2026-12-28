use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

/// Chromium writes a streaming WebM without duration or a seek index. Copy the tracks
/// into a finalized container before Studio reads metadata or imports the recording.
/// The caller supplies a unique stem and a bundled FFmpeg command.
pub(super) fn save(
    dir: &Path,
    stem: &str,
    bytes: &[u8],
    ffmpeg: &mut Command,
) -> Result<PathBuf, String> {
    let raw = dir.join(format!("{stem}.capture.webm"));
    let output = dir.join(format!("{stem}.webm"));
    fs::write(&raw, bytes).map_err(|e| format!("Failed to write recording: {e}"))?;

    let result = ffmpeg
        .args(["-nostdin", "-n", "-v", "error", "-i"])
        .arg(&raw)
        .args(["-map", "0", "-c", "copy"])
        .arg(&output)
        .output();
    match result {
        Ok(done) if done.status.success() && output.metadata().is_ok_and(|m| m.len() > 0) => {
            if let Err(e) = fs::remove_file(&raw) {
                eprintln!("Unable to remove temporary recording: {e}");
            }
            Ok(output)
        }
        failed => {
            let reason = match failed {
                Ok(done) => String::from_utf8_lossy(&done.stderr).into_owned(),
                Err(e) => e.to_string(),
            };
            Err(format!(
                "Could not finalize recording. Original saved at {}. {reason}",
                raw.display()
            ))
        }
    }
}
