use once_cell::sync::Lazy;
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use tauri::Emitter;
use tokio::sync::oneshot;

use crate::ffmpeg_utils::{
    detect_hardware_encoder, extract_duration_from_ffmpeg_output, get_video_info, parse_ffmpeg_time,
};
use crate::storage;
use crate::thumbnail_utils::generate_thumbnail_hybrid;

mod kick_downloads_helpers;
use kick_downloads_helpers::{no_window, resolve_kick_ytdlp_binary, resolve_kick_ffmpeg_binary};

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct DownloadProgress {
    pub download_id: String,
    pub progress: f64,
    pub current_time: Option<f64>,
    pub total_time: Option<f64>,
    pub status: String,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct DownloadResult {
    pub download_id: String,
    pub success: bool,
    pub file_path: Option<String>,
    pub thumbnail_path: Option<String>,
    pub duration: Option<f64>,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub codec: Option<String>,
    pub file_size: Option<u64>,
    pub error: Option<String>,
}

#[derive(Debug, Clone)]
pub struct DownloadMetadata {
    pub output_path: Option<String>,
    pub thumbnail_path: Option<String>,
    #[allow(dead_code)]
    pub started_at: std::time::SystemTime,
    #[allow(dead_code)]
    pub process_id: Option<u32>,
}

use tauri_plugin_shell::process::CommandChild;

/// Full VOD remux/encode strategy for `run_full_download_with_encoder`.
#[derive(Debug, Clone, Copy)]
enum FullDownloadCodecMode {
    /// `-c copy` for both (fastest; breaks on some HLS timestamp edge cases).
    #[allow(dead_code)] // Kept for optional fast path if we re-test full copy on a source
    StreamCopy,
    /// Re-encode video and AAC audio (slow; most compatible).
    ReencodeVideo,
    /// Copy video, re-encode audio to AAC (near copy speed; fixes many Kick HLS audio DTS/corrupt issues).
    CopyVideoAacAudio,
}

pub static ACTIVE_DOWNLOADS: Lazy<Arc<Mutex<HashMap<String, bool>>>> =
    Lazy::new(|| Arc::new(Mutex::new(HashMap::new())));
pub static ACTIVE_FFMPEG_PROCESSES: Lazy<Arc<Mutex<HashMap<String, CommandChild>>>> =
    Lazy::new(|| Arc::new(Mutex::new(HashMap::new())));
pub static DOWNLOAD_METADATA: Lazy<Arc<Mutex<HashMap<String, DownloadMetadata>>>> =
    Lazy::new(|| Arc::new(Mutex::new(HashMap::new())));
pub static ACTIVE_DOWNLOAD_CANCELLERS: Lazy<Arc<Mutex<HashMap<String, oneshot::Sender<()>>>>> =
    Lazy::new(|| Arc::new(Mutex::new(HashMap::new())));

// Helper function to format time for filename
fn format_time_for_filename(seconds: f64) -> String {
    let h = (seconds / 3600.0) as u32;
    let m = ((seconds % 3600.0) / 60.0) as u32;
    let s = (seconds % 60.0) as u32;
    format!("{:02}{:02}{:02}", h, m, s)
}

/// Helper function to run FFmpeg segment download with a specific encoder
/// Returns Ok(()) on success, Err(error_message) on failure
async fn run_segment_download_with_encoder(
    app: &tauri::AppHandle,
    download_id: &str,
    video_url: &str,
    output_path: &str,
    start_time: f64,
    segment_duration: f64,
    encoder: &str,
    cancel_rx: &mut oneshot::Receiver<()>,
) -> Result<(), String> {
    use tauri_plugin_shell::ShellExt;

    println!("[Rust] Running segment download with encoder: {}", encoder);

    let shell = app.shell();
    let cmd = shell
        .sidecar("ffmpeg")
        .map_err(|e| format!("Failed to create ffmpeg sidecar: {}", e))?;

    let preset = if encoder == "libx264" {
        "ultrafast"
    } else {
        "fast"
    };
    let is_hls = video_url.contains(".m3u8") || video_url.contains("/playlist/");

    let start_time_str = format!("{:.3}", start_time);
    let segment_duration_str = format!("{:.3}", segment_duration);
    let referer_header = "Referer: https://kick.com\r\nOrigin: https://kick.com\r\n";
    let user_agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

    let mut args: Vec<&str> = Vec::new();
    // HLS-specific input options must come before -i
    if is_hls {
        args.extend_from_slice(&[
            "-reconnect",
            "1",
            "-reconnect_streamed",
            "1",
            "-reconnect_delay_max",
            "5",
            "-headers",
            referer_header,
            "-user_agent",
            user_agent,
        ]);
    }
    args.extend_from_slice(&[
        "-ss",
        &start_time_str,
        "-i",
        video_url,
        "-t",
        &segment_duration_str,
        "-c:v",
        encoder,
        "-preset",
        preset,
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-map",
        "0:v:0?",
        "-map",
        "0:a:0?",
        "-avoid_negative_ts",
        "make_zero",
        "-movflags",
        "+faststart",
        "-progress",
        "pipe:2",
        "-v",
        "warning",
        "-y",
        output_path,
    ]);

    let (mut rx, child) = cmd
        .args(args)
        .spawn()
        .map_err(|e| format!("Failed to spawn ffmpeg sidecar: {}", e))?;

    let total_duration = segment_duration;
    let app_clone = app.clone();
    let download_id_owned = download_id.to_string();

    let mut line_buffer = String::new();
    let mut last_progress_time = std::time::Instant::now();
    let mut lines_processed = 0;
    let mut success = false;
    let mut last_error: Option<String> = None;
    let mut last_hls_out_time: Option<f64> = None;
    let mut hls_cumulative: f64 = 0.0;

    loop {
        tokio::select! {
            event = rx.recv() => {
                match event {
                    Some(event) => {
        match event {
            tauri_plugin_shell::process::CommandEvent::Stderr(data) => {
                let chunk = String::from_utf8_lossy(&data);
                line_buffer.push_str(&chunk);

                while let Some(newline_pos) = line_buffer.find('\n') {
                    let line = line_buffer[..newline_pos].trim().to_string();
                    line_buffer.drain(..=newline_pos);

                    if line.is_empty() { continue; }

                    lines_processed += 1;
                    if lines_processed % 50 == 0 {
                        println!("[Rust] Processed {} lines from FFmpeg stderr", lines_processed);
                    }

                    // Look for out_time= lines (current time in HH:MM:SS.ms format)
                    if line.starts_with("out_time=") {
                        if let Some(time_str) = line.strip_prefix("out_time=") {
                            // Log raw time string for debugging
                            if lines_processed <= 5 {
                                println!("[Rust] FFmpeg out_time raw: '{}'", time_str);
                            }
                            if let Some(current_time) = parse_ffmpeg_time(time_str) {
                                // Skip negative times (happens at start of HLS downloads)
                                if current_time < 0.0 {
                                    if lines_processed <= 5 {
                                        println!("[Rust] Skipping negative time: {}", current_time);
                                    }
                                    continue;
                                }
                                const HLS_DISCONTINUITY_SEC: f64 = 2.0;
                                let monotonic = if is_hls {
                                    if let Some(prev) = last_hls_out_time {
                                        if current_time + HLS_DISCONTINUITY_SEC < prev {
                                            hls_cumulative += prev;
                                        }
                                    }
                                    last_hls_out_time = Some(current_time);
                                    hls_cumulative + current_time
                                } else {
                                    current_time
                                };
                                let progress = ((monotonic / total_duration) * 100.0).clamp(0.0, 95.0);

                                if last_progress_time.elapsed().as_secs() >= 1 {
                                    println!("[Rust] Emitting progress: {}% (time: {}/{})", progress, monotonic, total_duration);
                                    let _ = app_clone.emit("download-progress", DownloadProgress {
                                        download_id: download_id_owned.clone(),
                                        progress,
                                        current_time: Some(monotonic),
                                        total_time: Some(total_duration),
                                        status: "Downloading segment...".to_string(),
                                    });
                                    last_progress_time = std::time::Instant::now();
                                }
                            } else if lines_processed <= 5 {
                                println!("[Rust] Failed to parse time: '{}'", time_str);
                            }
                        }
                    } else if !line.starts_with("frame=") && !line.starts_with("fps=")
                        && !line.starts_with("stream_") && !line.starts_with("bitrate=")
                        && !line.starts_with("total_size=") && !line.starts_with("out_time_ms=")
                        && !line.starts_with("out_time_us=") && !line.starts_with("dup_frames=")
                        && !line.starts_with("drop_frames=") && !line.starts_with("speed=")
                        && !line.starts_with("progress=") {
                        // This is likely an error or warning message from FFmpeg
                        println!("[Rust] FFmpeg output: {}", line);
                        // Only capture as error if it looks like an error
                        if line.to_lowercase().contains("error") || line.to_lowercase().contains("failed")
                            || line.to_lowercase().contains("invalid") || line.to_lowercase().contains("cannot")
                            || line.to_lowercase().contains("no such") || line.to_lowercase().contains("not found")
                            || line.to_lowercase().contains("nvenc") || line.to_lowercase().contains("encoder") {
                            last_error = Some(line.clone());
                        }
                    }
                }
            }
            tauri_plugin_shell::process::CommandEvent::Terminated(payload) => {
                if let Some(code) = payload.code {
                    if code == 0 {
                        println!("[Rust] FFmpeg segment download completed successfully");
                        success = true;
                    } else {
                        println!("[Rust] FFmpeg segment download failed with exit code: {}", code);
                        if last_error.is_none() {
                            last_error = Some(format!("FFmpeg exited with code {}", code));
                        }
                    }
                } else {
                    println!("[Rust] FFmpeg segment download terminated without exit code");
                    if last_error.is_none() {
                        last_error = Some("FFmpeg terminated unexpectedly".to_string());
                    }
                }
                break;
            }
            _ => {}
        }
                    }
                    None => break,
                }
            }
            _ = &mut *cancel_rx => {
                println!("[Rust] Download cancelled, terminating FFmpeg...");
                let _ = child.kill();
                return Err("Download cancelled".to_string());
            }
        }
    }

    if success {
        Ok(())
    } else {
        Err(format!(
            "FFmpeg segment download failed: {}",
            last_error.unwrap_or_else(|| "Unknown error".to_string())
        ))
    }
}

/// Helper function to run FFmpeg full VOD download with a specific encoder
/// Returns Ok(()) on success, Err(error_message) on failure
async fn run_full_download_with_encoder(
    app: &tauri::AppHandle,
    download_id: &str,
    video_url: &str,
    output_path: &str,
    estimated_duration: Option<f64>,
    encoder: &str,
    codec_mode: FullDownloadCodecMode,
    cancel_rx: &mut oneshot::Receiver<()>,
) -> Result<(), String> {
    use tauri_plugin_shell::ShellExt;

    println!(
        "[Rust] Running full download: mode={:?} video_encoder={}",
        codec_mode, encoder
    );

    let shell = app.shell();
    let cmd = shell
        .sidecar("ffmpeg")
        .map_err(|e| format!("Failed to create ffmpeg sidecar: {}", e))?;

    let preset = if matches!(codec_mode, FullDownloadCodecMode::ReencodeVideo) && encoder == "libx264"
    {
        "ultrafast"
    } else {
        "fast"
    };
    let is_hls = video_url.contains(".m3u8") || video_url.contains("/playlist/");
    let referer_header = "Referer: https://kick.com\r\nOrigin: https://kick.com\r\n";
    let user_agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

    // Build args based on whether we're copying or encoding
    let mut args: Vec<&str> = Vec::new();
    // HLS-specific input options must come before -i
    if is_hls {
        args.extend_from_slice(&[
            // Network optimizations
            "-reconnect",
            "1",
            "-reconnect_streamed",
            "1",
            "-reconnect_delay_max",
            "5",
            "-http_persistent",
            "1",  // Reuse HTTP connections for speed
            "-multiple_requests",
            "1",  // Enable parallel segment downloads
            "-timeout",
            "5000000",  // 5 second timeout (microseconds)
            "-rw_timeout",
            "5000000",  // Read/write timeout
            // Buffer optimizations
            "-probesize",
            "10M",  // Faster stream detection
            "-analyzeduration",
            "5M",  // Faster format analysis
            // Headers
            "-headers",
            referer_header,
            "-user_agent",
            user_agent,
        ]);
    }
    match codec_mode {
        FullDownloadCodecMode::StreamCopy => {
        args.extend_from_slice(&[
            "-i",
            video_url,
            "-c:v",
            "copy",
            "-c:a",
            "copy",  // Copy audio too for maximum speed
            "-map",
            "0:v:0?",
            "-map",
            "0:a:0?",
            "-copyts",  // Copy timestamps as-is for accuracy
            "-start_at_zero",  // Normalize to zero start time
            "-movflags",
            "+faststart",
            "-fflags",
            "+genpts+igndts",  // Generate PTS, ignore DTS issues
            "-progress",
            "pipe:2",
            "-v",
            "warning",
            "-y",
            "-bsf:a",
            "aac_adtstoasc",  // Convert ADTS to ASC for MP4 container
            output_path,
        ]);
        }
        FullDownloadCodecMode::CopyVideoAacAudio => {
        args.extend_from_slice(&[
            "-i",
            video_url,
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-map",
            "0:v:0?",
            "-map",
            "0:a:0?",
            "-avoid_negative_ts",
            "make_zero",
            "-max_muxing_queue_size",
            "1024",
            "-movflags",
            "+faststart",
            "-progress",
            "pipe:2",
            "-v",
            "warning",
            "-y",
            output_path,
        ]);
        }
        FullDownloadCodecMode::ReencodeVideo => {
        args.extend_from_slice(&[
            "-i",
            video_url,
            "-c:v",
            encoder,
            "-preset",
            preset,
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-map",
            "0:v:0?",
            "-map",
            "0:a:0?",
            "-avoid_negative_ts",
            "make_zero",
            "-movflags",
            "+faststart",
            "-progress",
            "pipe:2",
            "-v",
            "warning",
            "-y",
            output_path,
        ]);
        }
    }

    let (mut rx, child) = cmd
        .args(args)
        .spawn()
        .map_err(|e| format!("Failed to spawn ffmpeg sidecar: {}", e))?;

    let mut total_duration = estimated_duration.unwrap_or(600.0);
    let app_clone = app.clone();
    let download_id_owned = download_id.to_string();

    let mut line_buffer = String::new();
    let mut last_progress_time = std::time::Instant::now();
    let mut lines_processed = 0;
    let mut success = false;
    let mut last_error: Option<String> = None;
    // HLS: `out_time` can jump backward after `-reconnect`; keep a cumulative offset for stable progress.
    let mut last_hls_out_time: Option<f64> = None;
    let mut hls_cumulative: f64 = 0.0;

    loop {
        tokio::select! {
            event = rx.recv() => {
                match event {
                    Some(event) => {
        match event {
            tauri_plugin_shell::process::CommandEvent::Stderr(data) => {
                let chunk = String::from_utf8_lossy(&data);
                line_buffer.push_str(&chunk);

                while let Some(newline_pos) = line_buffer.find('\n') {
                    let line = line_buffer[..newline_pos].trim().to_string();
                    line_buffer.drain(..=newline_pos);

                    if line.is_empty() { continue; }

                    lines_processed += 1;
                    if lines_processed % 50 == 0 {
                        println!("[Rust] Processed {} lines from FFmpeg stderr", lines_processed);
                    }

                    if line.starts_with("out_time=") {
                        if let Some(time_str) = line.strip_prefix("out_time=") {
                            // Log raw time string for debugging
                            if lines_processed <= 5 {
                                println!("[Rust] FFmpeg out_time raw: '{}'", time_str);
                            }
                            if let Some(current_time) = parse_ffmpeg_time(time_str) {
                                // Skip negative times (happens at start of HLS downloads)
                                if current_time < 0.0 {
                                    if lines_processed <= 5 {
                                        println!("[Rust] Skipping negative time: {}", current_time);
                                    }
                                    continue;
                                }
                                const HLS_DISCONTINUITY_SEC: f64 = 2.0;
                                let monotonic = if is_hls {
                                    if let Some(prev) = last_hls_out_time {
                                        if current_time + HLS_DISCONTINUITY_SEC < prev {
                                            hls_cumulative += prev;
                                            println!(
                                                "[Rust] HLS out_time jumped back ({:.1}s -> {:.1}s); \
                                                 offset {:.1}s (reconnect/playlist refresh?)",
                                                prev, current_time, hls_cumulative
                                            );
                                        }
                                    }
                                    last_hls_out_time = Some(current_time);
                                    hls_cumulative + current_time
                                } else {
                                    current_time
                                };
                                // Update duration estimate if needed
                                if monotonic > total_duration {
                                    total_duration = monotonic * 1.1;
                                }

                                let progress = ((monotonic / total_duration) * 100.0).clamp(0.0, 95.0);

                                if last_progress_time.elapsed().as_secs() >= 1 {
                                    println!("[Rust] Emitting progress: {}% (time: {}/{})", progress, monotonic, total_duration);
                                    let _ = app_clone.emit("download-progress", DownloadProgress {
                                        download_id: download_id_owned.clone(),
                                        progress,
                                        current_time: Some(monotonic),
                                        total_time: Some(total_duration),
                                        status: "Downloading video...".to_string(),
                                    });
                                    last_progress_time = std::time::Instant::now();
                                }
                            } else if lines_processed <= 5 {
                                println!("[Rust] Failed to parse time: '{}'", time_str);
                            }
                        }
                    } else if !line.starts_with("frame=") && !line.starts_with("fps=")
                        && !line.starts_with("stream_") && !line.starts_with("bitrate=")
                        && !line.starts_with("total_size=") && !line.starts_with("out_time_ms=")
                        && !line.starts_with("out_time_us=") && !line.starts_with("dup_frames=")
                        && !line.starts_with("drop_frames=") && !line.starts_with("speed=")
                        && !line.starts_with("progress=") {
                        // This is likely an error or warning message from FFmpeg
                        println!("[Rust] FFmpeg output: {}", line);
                        if line.to_lowercase().contains("error") || line.to_lowercase().contains("failed")
                            || line.to_lowercase().contains("invalid") || line.to_lowercase().contains("cannot")
                            || line.to_lowercase().contains("no such") || line.to_lowercase().contains("not found")
                            || line.to_lowercase().contains("nvenc") || line.to_lowercase().contains("encoder") {
                            last_error = Some(line.clone());
                        }
                    }
                }
            }
            tauri_plugin_shell::process::CommandEvent::Terminated(payload) => {
                if let Some(code) = payload.code {
                    if code == 0 {
                        println!("[Rust] FFmpeg download completed successfully");
                        success = true;
                    } else {
                        println!("[Rust] FFmpeg download failed with exit code: {}", code);
                        if last_error.is_none() {
                            last_error = Some(format!("FFmpeg exited with code {}", code));
                        }
                    }
                } else {
                    println!("[Rust] FFmpeg download terminated without exit code");
                    if last_error.is_none() {
                        last_error = Some("FFmpeg terminated unexpectedly".to_string());
                    }
                }
                break;
            }
            _ => {}
        }
                    }
                    None => break,
                }
            }
            _ = &mut *cancel_rx => {
                println!("[Rust] Download cancelled, terminating FFmpeg...");
                let _ = child.kill();
                return Err("Download cancelled".to_string());
            }
        }
    }

    if success {
        Ok(())
    } else {
        Err(format!(
            "FFmpeg download failed: {}",
            last_error.unwrap_or_else(|| "Unknown error".to_string())
        ))
    }
}

#[tauri::command]
pub async fn download_pumpfun_vod_segment(
    app: tauri::AppHandle,
    download_id: String,
    title: String,
    video_url: String,
    mint_id: String,
    start_time: f64,
    end_time: f64,
) -> Result<(), String> {
    println!("[Rust] download_pumpfun_vod_segment called with:");
    println!("[Rust]   download_id: {}", download_id);
    println!("[Rust]   title: {}", title);
    println!("[Rust]   video_url: {}", video_url);
    println!("[Rust]   mint_id: {}", mint_id);
    println!("[Rust]   start_time: {}", start_time);
    println!("[Rust]   end_time: {}", end_time);

    // Validate time range
    if start_time < 0.0 || end_time <= start_time {
        return Err("Invalid time range specified".to_string());
    }

    let segment_duration = end_time - start_time;
    if segment_duration < 10.0 {
        return Err("Segment too short (minimum 10 seconds)".to_string());
    }

    // Check if download already exists
    {
        let mut downloads = ACTIVE_DOWNLOADS.lock().unwrap();
        if downloads.contains_key(&download_id) {
            println!("[Rust] Download already in progress: {}", download_id);
            return Err("Download already in progress".to_string());
        }
        downloads.insert(download_id.clone(), true);
        println!("[Rust] Download registered: {}", download_id);
    }

    // Clean up when done
    let cleanup_download = {
        let download_id = download_id.clone();
        let downloads = ACTIVE_DOWNLOADS.clone();
        move || {
            println!("[Rust] Cleaning up download: {}", download_id);
            let mut downloads = downloads.lock().unwrap();
            downloads.remove(&download_id);
        }
    };

    // Create cancellation channel
    let (cancel_tx, mut cancel_rx) = oneshot::channel::<()>();
    {
        let mut cancellers = ACTIVE_DOWNLOAD_CANCELLERS.lock().unwrap();
        cancellers.insert(download_id.clone(), cancel_tx);
    }

    // Get storage paths
    println!("[Rust] Getting storage paths...");
    let paths = storage::init_storage_dirs().map_err(|e| {
        println!("[Rust] Failed to get storage paths: {}", e);
        format!("Failed to get storage paths: {}", e)
    })?;

    println!(
        "[Rust] Storage paths retrieved. Videos dir: {}",
        paths.videos.display()
    );

    // Generate filename with segment info
    let safe_title = title
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || c == '_' || c == '-' {
                c
            } else {
                '_'
            }
        })
        .collect::<String>();

    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|e| format!("Failed to get timestamp: {}", e))?
        .as_secs();

    let mint_prefix = if mint_id.len() >= 8 {
        &mint_id[..8]
    } else {
        &mint_id
    };

    // Format times for filename (start-end)
    let start_formatted = format_time_for_filename(start_time);
    let end_formatted = format_time_for_filename(end_time);

    let filename = format!(
        "pumpfun_{}_{}_{}_{}_{}.mp4",
        mint_prefix, safe_title, start_formatted, end_formatted, timestamp
    );
    let video_path = paths.videos.join(&filename);

    println!("[Rust] Generated filename: {}", filename);
    println!("[Rust] Full video path: {}", video_path.display());

    // Store download metadata for cleanup
    {
        let mut metadata_map = DOWNLOAD_METADATA.lock().unwrap();
        metadata_map.insert(
            download_id.clone(),
            DownloadMetadata {
                output_path: Some(video_path.to_string_lossy().to_string()),
                thumbnail_path: None, // We'll set this when/if it's generated
                started_at: std::time::SystemTime::now(),
                process_id: None,
            },
        );
    }

    // Send initial progress
    println!("[Rust] Sending initial progress event...");
    let progress_result = app.emit(
        "download-progress",
        DownloadProgress {
            download_id: download_id.clone(),
            progress: 0.0,
            current_time: Some(0.0),
            total_time: Some(segment_duration),
            status: "Starting segment download...".to_string(),
        },
    );

    if let Err(e) = progress_result {
        println!("[Rust] Failed to emit initial progress: {}", e);
    } else {
        println!("[Rust] Initial progress sent successfully");
    }

    // Clone app handle for use in async block
    let app_clone = app.clone();
    let download_id_clone = download_id.clone();
    println!("[Rust] Starting async segment download task...");

    let result = tokio::spawn(async move {
        use tauri_plugin_shell::ShellExt;
        
        println!("[Rust] Async task started for segment download: {}", download_id_clone);

        // Detect hardware encoder
        let encoder = detect_hardware_encoder(&app_clone).await.unwrap_or_else(|| "libx264".to_string());
        println!("[Rust] Detected encoder: {}", encoder);

        let video_path_str = video_path.to_string_lossy().to_string();

        // Try download with detected encoder first
        let download_result = run_segment_download_with_encoder(
            &app_clone,
            &download_id_clone,
            &video_url,
            &video_path_str,
            start_time,
            segment_duration,
            &encoder,
            &mut cancel_rx,
        ).await;

        // If hardware encoder failed and we weren't already using software, retry with software
        let download_result = match download_result {
            Err(ref e) if encoder != "libx264" => {
                println!("[Rust] Hardware encoder ({}) failed: {}. Retrying with software encoder (libx264)...", encoder, e);
                run_segment_download_with_encoder(
                    &app_clone,
                    &download_id_clone,
                    &video_url,
                    &video_path_str,
                    start_time,
                    segment_duration,
                    "libx264",
                    &mut cancel_rx,
                ).await
            }
            other => other,
        };

        // Check result
        download_result?;

        // Check for cancellation before post-processing
        if cancel_rx.try_recv().is_ok() {
            println!("[Rust] Segment download cancelled before post-processing");
            let _ = std::fs::remove_file(&video_path);
            return Err("Download cancelled".to_string());
        }

        println!("[Rust] Segment download completed successfully");

        // Get file metadata
        let metadata = match std::fs::metadata(&video_path) {
            Ok(meta) => {
                println!("[Rust] Segment file metadata obtained, size: {} bytes", meta.len());
                meta
            }
            Err(e) => {
                println!("[Rust] Failed to get segment file metadata: {}", e);
                return Err(format!("Failed to get segment file metadata: {}", e));
            }
        };
        let file_size = metadata.len();

        // Check for cancellation before thumbnail generation
        if cancel_rx.try_recv().is_ok() {
            println!("[Rust] Segment download cancelled before thumbnail generation");
            let _ = std::fs::remove_file(&video_path);
            return Err("Download cancelled".to_string());
        }

        // Generate thumbnail for segment
        println!("[Rust] Generating thumbnail for segment...");
        let shell = app_clone.shell();
        let thumbnail_path = paths.thumbnails.join(format!("{}_thumb.jpg", filename.replace(".mp4", "")));
        let thumbnail_result = match shell.sidecar("ffmpeg") {
            Ok(ffmpeg) => {
                match ffmpeg.args([
                    "-ss", "00:00:05",
                    "-i", video_path.to_str().ok_or("Invalid video path")?,
                    "-vframes", "1",
                    "-vf", "scale=320:-1",
                    "-y",
                    thumbnail_path.to_str().ok_or("Invalid thumbnail path")?,
                ]).output().await {
                    Ok(output) => {
                        println!("[Rust] Segment thumbnail generation completed, success: {}", output.status.success());
                        Some(output)
                    }
                    Err(e) => {
                        println!("[Rust] Failed to generate segment thumbnail: {}", e);
                        None
                    }
                }
            }
            Err(e) => {
                println!("[Rust] Failed to get ffmpeg for segment thumbnail: {}", e);
                None
            }
        };

        let thumbnail_path_str = if let Some(ref result) = thumbnail_result {
            if result.status.success() {
                println!("[Rust] Segment thumbnail saved to: {}", thumbnail_path.display());
                Some(thumbnail_path.to_string_lossy().to_string())
            } else {
                println!("[Rust] Segment thumbnail generation failed");
                None
            }
        } else {
            println!("[Rust] No segment thumbnail result");
            None
        };

        // Check for cancellation before video info extraction
        if cancel_rx.try_recv().is_ok() {
            println!("[Rust] Segment download cancelled before video info extraction");
            let _ = std::fs::remove_file(&video_path);
            if let Some(ref thumb_path) = thumbnail_path_str {
                let _ = std::fs::remove_file(thumb_path);
            }
            return Err("Download cancelled".to_string());
        }

        // Get video dimensions, codec info, and actual duration from file
        println!("[Rust] Getting detailed segment video info...");
        let video_info = get_video_info(&app_clone, &video_path).await.ok();
        let (width, height, codec, probed_duration) = if let Some(ref info) = video_info {
            println!("[Rust] Segment video info - width: {}, height: {}, codec: {}, probed duration: {:?}", info.width, info.height, info.codec, info.duration);
            (Some(info.width), Some(info.height), Some(info.codec.clone()), info.duration)
        } else {
            println!("[Rust] Could not get detailed segment video info");
            (None, None, None, None)
        };

        // For segment downloads, always use the calculated segment_duration (end_time - start_time)
        // The FFmpeg probe often returns the original VOD duration instead of the actual segment duration
        let final_duration = segment_duration;
        println!("[Rust] Final segment duration: {} (probed: {:?}, using calculated: {})", final_duration, probed_duration, segment_duration);

        println!("[Rust] Segment download task completed successfully");
        Ok(DownloadResult {
            download_id: download_id_clone,
            success: true,
            file_path: Some(video_path.to_string_lossy().to_string()),
            thumbnail_path: thumbnail_path_str,
            duration: Some(final_duration),
            width,
            height,
            codec,
            file_size: Some(file_size),
            error: None,
        })
    }).await;

    println!("[Rust] Async segment download task completed");

    cleanup_download();

    println!("[Rust] Processing segment download result...");
    match result {
        Ok(Ok(download_result)) => {
            println!(
                "[Rust] Segment download successful! File: {:?}",
                download_result.file_path
            );

            // Send final progress
            println!("[Rust] Sending segment completion progress (100%)");
            let progress_result = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 100.0,
                    current_time: None,
                    total_time: None,
                    status: "Segment download completed!".to_string(),
                },
            );

            if let Err(e) = progress_result {
                println!("[Rust] Failed to send segment completion progress: {}", e);
            }

            // Send completion event
            println!("[Rust] Sending segment completion event...");
            let completion_result = app.emit("download-complete", download_result);
            if let Err(e) = completion_result {
                println!("[Rust] Failed to send segment completion event: {}", e);
            } else {
                println!("[Rust] Segment completion event sent successfully");
            }

            Ok(())
        }
        Ok(Err(e)) => {
            let error_msg = format!("Segment download failed: {}", e);
            println!("[Rust] Segment download failed: {}", error_msg);

            // Send error progress
            let _ = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 0.0,
                    current_time: None,
                    total_time: None,
                    status: error_msg.clone(),
                },
            );

            // Send error event
            let _ = app.emit(
                "download-complete",
                DownloadResult {
                    download_id,
                    success: false,
                    file_path: None,
                    thumbnail_path: None,
                    duration: None,
                    width: None,
                    height: None,
                    codec: None,
                    file_size: None,
                    error: Some(error_msg),
                },
            );

            Err(e)
        }
        Err(e) => {
            let error_msg = format!("Segment download task failed: {}", e);
            println!("[Rust] Segment download task failed: {}", error_msg);

            // Send error progress
            let _ = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 0.0,
                    current_time: None,
                    total_time: None,
                    status: error_msg.clone(),
                },
            );

            // Send error event
            let _ = app.emit(
                "download-complete",
                DownloadResult {
                    download_id,
                    success: false,
                    file_path: None,
                    thumbnail_path: None,
                    duration: None,
                    width: None,
                    height: None,
                    codec: None,
                    file_size: None,
                    error: Some(error_msg),
                },
            );

            Err(format!("Segment download task failed: {}", e))
        }
    }
}

#[tauri::command]
pub async fn download_pumpfun_vod(
    app: tauri::AppHandle,
    download_id: String,
    title: String,
    video_url: String,
    mint_id: String,
) -> Result<(), String> {
    println!("[Rust] download_pumpfun_vod called with:");
    println!("[Rust]   download_id: {}", download_id);
    println!("[Rust]   title: {}", title);
    println!("[Rust]   video_url: {}", video_url);
    println!("[Rust]   mint_id: {}", mint_id);

    // Check if download already exists
    {
        let mut downloads = ACTIVE_DOWNLOADS.lock().unwrap();
        if downloads.contains_key(&download_id) {
            println!("[Rust] Download already in progress: {}", download_id);
            return Err("Download already in progress".to_string());
        }
        downloads.insert(download_id.clone(), true);
        println!("[Rust] Download registered: {}", download_id);
    }

    // Clean up when done
    let cleanup_download = {
        let download_id = download_id.clone();
        let downloads = ACTIVE_DOWNLOADS.clone();
        move || {
            println!("[Rust] Cleaning up download: {}", download_id);
            let mut downloads = downloads.lock().unwrap();
            downloads.remove(&download_id);
        }
    };

    // Create cancellation channel
    let (cancel_tx, mut cancel_rx) = oneshot::channel::<()>();
    {
        let mut cancellers = ACTIVE_DOWNLOAD_CANCELLERS.lock().unwrap();
        cancellers.insert(download_id.clone(), cancel_tx);
    }

    // Get storage paths
    println!("[Rust] Getting storage paths...");
    let paths = storage::init_storage_dirs().map_err(|e| {
        println!("[Rust] Failed to get storage paths: {}", e);
        format!("Failed to get storage paths: {}", e)
    })?;

    println!(
        "[Rust] Storage paths retrieved. Videos dir: {}",
        paths.videos.display()
    );

    // Generate filename
    let safe_title = title
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || c == '_' || c == '-' {
                c
            } else {
                '_'
            }
        })
        .collect::<String>();

    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|e| format!("Failed to get timestamp: {}", e))?
        .as_secs();

    let mint_prefix = if mint_id.len() >= 8 {
        &mint_id[..8]
    } else {
        &mint_id
    };
    let filename = format!("pumpfun_{}_{}_{}.mp4", mint_prefix, safe_title, timestamp);
    let video_path = paths.videos.join(&filename);

    println!("[Rust] Generated filename: {}", filename);
    println!("[Rust] Full video path: {}", video_path.display());

    // Store download metadata for cleanup
    {
        let mut metadata_map = DOWNLOAD_METADATA.lock().unwrap();
        metadata_map.insert(
            download_id.clone(),
            DownloadMetadata {
                output_path: Some(video_path.to_string_lossy().to_string()),
                thumbnail_path: None, // We'll set this when/if it's generated
                started_at: std::time::SystemTime::now(),
                process_id: None,
            },
        );
    }

    // Send initial progress
    println!("[Rust] Sending initial progress event...");
    let progress_result = app.emit(
        "download-progress",
        DownloadProgress {
            download_id: download_id.clone(),
            progress: 0.0,
            current_time: None,
            total_time: None,
            status: "Starting download...".to_string(),
        },
    );

    if let Err(e) = progress_result {
        println!("[Rust] Failed to emit initial progress: {}", e);
    } else {
        println!("[Rust] Initial progress sent successfully");
    }

    // Clone app handle for use in async block
    let app_clone = app.clone();
    let download_id_clone = download_id.clone();
    println!("[Rust] Starting async download task...");

    let result = tokio::spawn(async move {
        use tauri_plugin_shell::ShellExt;
        
        println!("[Rust] Async task started for download: {}", download_id_clone);

        let shell = app_clone.shell();

        // First, get video info to get duration
        println!("[Rust] Running ffmpeg to get video info for URL: {}", video_url);
        let is_hls_probe = video_url.contains(".m3u8") || video_url.contains("/playlist/");
        let mut probe_args: Vec<&str> = Vec::new();
        if is_hls_probe {
            probe_args.extend_from_slice(&[
                "-reconnect", "1",
                "-reconnect_streamed", "1",
                "-reconnect_delay_max", "5",
                "-headers", "Referer: https://kick.com\r\nOrigin: https://kick.com\r\n",
                "-user_agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            ]);
        }
        probe_args.extend_from_slice(&["-i", &video_url, "-f", "null", "-t", "1", "-"]);
        let info_output = match shell.sidecar("ffmpeg") {
            Ok(ffmpeg) => {
                match ffmpeg.args(probe_args).output().await {
                    Ok(output) => output,
                    Err(e) => return Err(format!("Failed to run ffmpeg info: {}", e))
                }
            }
            Err(e) => return Err(format!("Failed to get ffmpeg sidecar: {}", e))
        };

        // Extract duration from stderr
        let stderr = String::from_utf8_lossy(&info_output.stderr);
        let duration = extract_duration_from_ffmpeg_output(&stderr);
        println!("[Rust] Video duration extracted: {:?}", duration);

        // Detect hardware encoder
        let encoder = detect_hardware_encoder(&app_clone).await.unwrap_or_else(|| "libx264".to_string());
        println!("[Rust] Detected encoder: {}", encoder);

        let video_path_str = video_path.to_string_lossy().to_string();

        // Try download with detected encoder first
        let download_result = run_full_download_with_encoder(
            &app_clone,
            &download_id_clone,
            &video_url,
            &video_path_str,
            duration,
            &encoder,
            FullDownloadCodecMode::ReencodeVideo,
            &mut cancel_rx,
        ).await;

        // If hardware encoder failed and we weren't already using software, retry with software
        let download_result = match download_result {
            Err(ref e) if encoder != "libx264" => {
                println!("[Rust] Hardware encoder ({}) failed: {}. Retrying with software encoder (libx264)...", encoder, e);
                run_full_download_with_encoder(
                    &app_clone,
                    &download_id_clone,
                    &video_url,
                    &video_path_str,
                    duration,
                    "libx264",
                    FullDownloadCodecMode::ReencodeVideo,
                    &mut cancel_rx,
                ).await
            }
            other => other,
        };

        // Check result
        download_result?;

        // Check for cancellation before post-processing
        if cancel_rx.try_recv().is_ok() {
            println!("[Rust] Download cancelled before post-processing");
            let _ = std::fs::remove_file(&video_path);
            return Err("Download cancelled".to_string());
        }

        println!("[Rust] Download completed successfully");

        // Get file metadata
        let metadata = match std::fs::metadata(&video_path) {
            Ok(meta) => {
                println!("[Rust] File metadata obtained, size: {} bytes", meta.len());
                meta
            }
            Err(e) => {
                println!("[Rust] Failed to get file metadata: {}", e);
                return Err(format!("Failed to get file metadata: {}", e));
            }
        };
        let file_size = metadata.len();

        // Check for cancellation before thumbnail generation
        if cancel_rx.try_recv().is_ok() {
            println!("[Rust] Download cancelled before thumbnail generation");
            let _ = std::fs::remove_file(&video_path);
            return Err("Download cancelled".to_string());
        }

        // Generate thumbnail
        println!("[Rust] Generating thumbnail...");
        let thumbnail_path = paths.thumbnails.join(format!("{}_thumb.jpg", filename.replace(".mp4", "")));
        let thumbnail_result = match shell.sidecar("ffmpeg") {
            Ok(ffmpeg) => {
                match ffmpeg.args([
                    "-ss", "00:00:05",
                    "-i", video_path.to_str().ok_or("Invalid video path")?,
                    "-vframes", "1",
                    "-vf", "scale=320:-1",
                    "-y",
                    thumbnail_path.to_str().ok_or("Invalid thumbnail path")?,
                ]).output().await {
                    Ok(output) => {
                        println!("[Rust] Thumbnail generation completed, success: {}", output.status.success());
                        Some(output)
                    }
                    Err(e) => {
                        println!("[Rust] Failed to generate thumbnail: {}", e);
                        None
                    }
                }
            }
            Err(e) => {
                println!("[Rust] Failed to get ffmpeg for thumbnail: {}", e);
                None
            }
        };

        let thumbnail_path_str = if let Some(ref result) = thumbnail_result {
            if result.status.success() {
                println!("[Rust] Thumbnail saved to: {}", thumbnail_path.display());
                Some(thumbnail_path.to_string_lossy().to_string())
            } else {
                println!("[Rust] Thumbnail generation failed");
                None
            }
        } else {
            println!("[Rust] No thumbnail result");
            None
        };

        // Check for cancellation before video info extraction
        if cancel_rx.try_recv().is_ok() {
            println!("[Rust] Download cancelled before video info extraction");
            let _ = std::fs::remove_file(&video_path);
            if let Some(ref thumb_path) = thumbnail_path_str {
                let _ = std::fs::remove_file(thumb_path);
            }
            return Err("Download cancelled".to_string());
        }

        // Get video dimensions, codec info, and actual duration from downloaded file
        println!("[Rust] Getting detailed video info...");
        let video_info = get_video_info(&app_clone, &video_path).await.ok();
        let (width, height, codec, actual_file_duration) = if let Some(ref info) = video_info {
            println!("[Rust] Video info - width: {}, height: {}, codec: {}, duration: {:?}", info.width, info.height, info.codec, info.duration);
            (Some(info.width), Some(info.height), Some(info.codec.clone()), info.duration)
        } else {
            println!("[Rust] Could not get detailed video info");
            (None, None, None, None)
        };

        // Prefer the actual file duration over the estimated duration from stream info
        let final_duration = actual_file_duration.or(duration);

        println!("[Rust] Download task completed successfully");
        Ok(DownloadResult {
            download_id: download_id_clone,
            success: true,
            file_path: Some(video_path.to_string_lossy().to_string()),
            thumbnail_path: thumbnail_path_str,
            duration: final_duration,
            width,
            height,
            codec,
            file_size: Some(file_size),
            error: None,
        })
    }).await;

    println!("[Rust] Async task completed");

    cleanup_download();

    println!("[Rust] Processing download result...");
    match result {
        Ok(Ok(download_result)) => {
            println!(
                "[Rust] Download successful! File: {:?}",
                download_result.file_path
            );

            // Send final progress
            println!("[Rust] Sending completion progress (100%)");
            let progress_result = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 100.0,
                    current_time: None,
                    total_time: None,
                    status: "Download completed!".to_string(),
                },
            );

            if let Err(e) = progress_result {
                println!("[Rust] Failed to send completion progress: {}", e);
            }

            // Send completion event
            println!("[Rust] Sending completion event...");
            let completion_result = app.emit("download-complete", download_result);
            if let Err(e) = completion_result {
                println!("[Rust] Failed to send completion event: {}", e);
            } else {
                println!("[Rust] Completion event sent successfully");
            }

            Ok(())
        }
        Ok(Err(e)) => {
            let error_msg = format!("Download failed: {}", e);
            println!("[Rust] Download failed: {}", error_msg);

            // Send error progress
            let _ = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 0.0,
                    current_time: None,
                    total_time: None,
                    status: error_msg.clone(),
                },
            );

            // Send error event
            let _ = app.emit(
                "download-complete",
                DownloadResult {
                    download_id,
                    success: false,
                    file_path: None,
                    thumbnail_path: None,
                    duration: None,
                    width: None,
                    height: None,
                    codec: None,
                    file_size: None,
                    error: Some(error_msg),
                },
            );

            Err(e)
        }
        Err(e) => {
            let error_msg = format!("Download task failed: {}", e);
            println!("[Rust] Download task failed: {}", error_msg);

            // Send error progress
            let _ = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 0.0,
                    current_time: None,
                    total_time: None,
                    status: error_msg.clone(),
                },
            );

            // Send error event
            let _ = app.emit(
                "download-complete",
                DownloadResult {
                    download_id,
                    success: false,
                    file_path: None,
                    thumbnail_path: None,
                    duration: None,
                    width: None,
                    height: None,
                    codec: None,
                    file_size: None,
                    error: Some(error_msg),
                },
            );

            Err(format!("Download task failed: {}", e))
        }
    }
}

#[tauri::command]
pub async fn download_kick_vod_segment(
    app: tauri::AppHandle,
    download_id: String,
    title: String,
    video_url: String,
    channel_slug: String,
    start_time: f64,
    end_time: f64,
) -> Result<(), String> {
    println!("[Rust] download_kick_vod_segment called with:");
    println!("[Rust]   download_id: {}", download_id);
    println!("[Rust]   title: {}", title);
    println!("[Rust]   video_url: {}", video_url);
    println!("[Rust]   channel_slug: {}", channel_slug);
    println!("[Rust]   start_time: {}", start_time);
    println!("[Rust]   end_time: {}", end_time);

    // Validate time range
    if start_time < 0.0 || end_time <= start_time {
        return Err("Invalid time range specified".to_string());
    }

    let segment_duration = end_time - start_time;
    if segment_duration < 10.0 {
        return Err("Segment too short (minimum 10 seconds)".to_string());
    }

    // Check if download already exists
    {
        let mut downloads = ACTIVE_DOWNLOADS.lock().unwrap();
        if downloads.contains_key(&download_id) {
            println!("[Rust] Download already in progress: {}", download_id);
            return Err("Download already in progress".to_string());
        }
        downloads.insert(download_id.clone(), true);
        println!("[Rust] Download registered: {}", download_id);
    }

    // Clean up when done
    let cleanup_download = {
        let download_id = download_id.clone();
        let downloads = ACTIVE_DOWNLOADS.clone();
        move || {
            println!("[Rust] Cleaning up download: {}", download_id);
            let mut downloads = downloads.lock().unwrap();
            downloads.remove(&download_id);
        }
    };

    // Create cancellation channel
    let (cancel_tx, mut cancel_rx) = oneshot::channel::<()>();
    {
        let mut cancellers = ACTIVE_DOWNLOAD_CANCELLERS.lock().unwrap();
        cancellers.insert(download_id.clone(), cancel_tx);
    }

    // Get storage paths
    println!("[Rust] Getting storage paths...");
    let paths = storage::init_storage_dirs().map_err(|e| {
        println!("[Rust] Failed to get storage paths: {}", e);
        format!("Failed to get storage paths: {}", e)
    })?;

    println!(
        "[Rust] Storage paths retrieved. Videos dir: {}",
        paths.videos.display()
    );

    // Generate filename with segment info
    let safe_title = title
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || c == '_' || c == '-' {
                c
            } else {
                '_'
            }
        })
        .collect::<String>();

    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|e| format!("Failed to get timestamp: {}", e))?
        .as_secs();

    let channel_prefix = if channel_slug.len() >= 8 {
        &channel_slug[..8]
    } else {
        &channel_slug
    };

    // Format times for filename (start-end)
    let start_formatted = format_time_for_filename(start_time);
    let end_formatted = format_time_for_filename(end_time);

    let filename = format!(
        "kick_{}_{}_{}_{}_{}.mp4",
        channel_prefix, safe_title, start_formatted, end_formatted, timestamp
    );
    let video_path = paths.videos.join(&filename);

    println!("[Rust] Generated filename: {}", filename);
    println!("[Rust] Full video path: {}", video_path.display());

    // Store download metadata for cleanup
    {
        let mut metadata_map = DOWNLOAD_METADATA.lock().unwrap();
        metadata_map.insert(
            download_id.clone(),
            DownloadMetadata {
                output_path: Some(video_path.to_string_lossy().to_string()),
                thumbnail_path: None, // We'll set this when/if it's generated
                started_at: std::time::SystemTime::now(),
                process_id: None,
            },
        );
    }

    // Send initial progress
    println!("[Rust] Sending initial progress event...");
    let progress_result = app.emit(
        "download-progress",
        DownloadProgress {
            download_id: download_id.clone(),
            progress: 0.0,
            current_time: Some(0.0),
            total_time: Some(segment_duration),
            status: "Starting segment download...".to_string(),
        },
    );

    if let Err(e) = progress_result {
        println!("[Rust] Failed to emit initial progress: {}", e);
    } else {
        println!("[Rust] Initial progress sent successfully");
    }

    // Clone app handle for use in async block
    let app_clone = app.clone();
    let download_id_clone = download_id.clone();
    println!("[Rust] Starting async segment download task...");

    let result = tokio::spawn(async move {
        use tauri_plugin_shell::ShellExt;
        
        println!("[Rust] Async task started for segment download: {}", download_id_clone);

        // Detect hardware encoder
        let encoder = detect_hardware_encoder(&app_clone).await.unwrap_or_else(|| "libx264".to_string());
        println!("[Rust] Detected encoder: {}", encoder);

        let video_path_str = video_path.to_string_lossy().to_string();

        let video_url = if is_kick_vod_page(&video_url) {
            resolve_kick_stream_url(&resolve_kick_ytdlp_binary()?, &video_url).await?
        } else {
            video_url
        };

        // Try download with detected encoder first
        let download_result = run_segment_download_with_encoder(
            &app_clone,
            &download_id_clone,
            &video_url,
            &video_path_str,
            start_time,
            segment_duration,
            &encoder,
            &mut cancel_rx,
        ).await;

        // If hardware encoder failed and we weren't already using software, retry with software
        let download_result = match download_result {
            Err(ref e) if encoder != "libx264" => {
                println!("[Rust] Hardware encoder ({}) failed: {}. Retrying with software encoder (libx264)...", encoder, e);
                run_segment_download_with_encoder(
                    &app_clone,
                    &download_id_clone,
                    &video_url,
                    &video_path_str,
                    start_time,
                    segment_duration,
                    "libx264",
                    &mut cancel_rx,
                ).await
            }
            other => other,
        };

        // Check result
        download_result?;

        // Check for cancellation before post-processing
        if cancel_rx.try_recv().is_ok() {
            println!("[Rust] Segment download cancelled before post-processing");
            let _ = std::fs::remove_file(&video_path);
            return Err("Download cancelled".to_string());
        }

        println!("[Rust] Segment download completed successfully");

        // Get file metadata
        let metadata = match std::fs::metadata(&video_path) {
            Ok(meta) => {
                println!("[Rust] Segment file metadata obtained, size: {} bytes", meta.len());
                meta
            }
            Err(e) => {
                println!("[Rust] Failed to get segment file metadata: {}", e);
                return Err(format!("Failed to get segment file metadata: {}", e));
            }
        };
        let file_size = metadata.len();

        // Check for cancellation before thumbnail generation
        if cancel_rx.try_recv().is_ok() {
            println!("[Rust] Segment download cancelled before thumbnail generation");
            let _ = std::fs::remove_file(&video_path);
            return Err("Download cancelled".to_string());
        }

        // Generate thumbnail for segment
        println!("[Rust] Generating thumbnail for segment...");
        let shell = app_clone.shell();
        let thumbnail_path = paths.thumbnails.join(format!("{}_thumb.jpg", filename.replace(".mp4", "")));
        let thumbnail_result = match shell.sidecar("ffmpeg") {
            Ok(ffmpeg) => {
                match ffmpeg.args([
                    "-ss", "00:00:05",
                    "-i", video_path.to_str().ok_or("Invalid video path")?,
                    "-vframes", "1",
                    "-vf", "scale=320:-1",
                    "-y",
                    thumbnail_path.to_str().ok_or("Invalid thumbnail path")?,
                ]).output().await {
                    Ok(output) => {
                        println!("[Rust] Segment thumbnail generation completed, success: {}", output.status.success());
                        Some(output)
                    }
                    Err(e) => {
                        println!("[Rust] Failed to generate segment thumbnail: {}", e);
                        None
                    }
                }
            }
            Err(e) => {
                println!("[Rust] Failed to get ffmpeg for segment thumbnail: {}", e);
                None
            }
        };

        let thumbnail_path_str = if let Some(ref result) = thumbnail_result {
            if result.status.success() {
                println!("[Rust] Segment thumbnail saved to: {}", thumbnail_path.display());
                Some(thumbnail_path.to_string_lossy().to_string())
            } else {
                println!("[Rust] Segment thumbnail generation failed");
                None
            }
        } else {
            println!("[Rust] No segment thumbnail result");
            None
        };

        // Check for cancellation before video info extraction
        if cancel_rx.try_recv().is_ok() {
            println!("[Rust] Segment download cancelled before video info extraction");
            let _ = std::fs::remove_file(&video_path);
            if let Some(ref thumb_path) = thumbnail_path_str {
                let _ = std::fs::remove_file(thumb_path);
            }
            return Err("Download cancelled".to_string());
        }

        // Get video dimensions, codec info, and actual duration from file
        println!("[Rust] Getting detailed segment video info...");
        let video_info = get_video_info(&app_clone, &video_path).await.ok();
        let (width, height, codec, probed_duration) = if let Some(ref info) = video_info {
            println!("[Rust] Segment video info - width: {}, height: {}, codec: {}, probed duration: {:?}", info.width, info.height, info.codec, info.duration);
            (Some(info.width), Some(info.height), Some(info.codec.clone()), info.duration)
        } else {
            println!("[Rust] Could not get detailed segment video info");
            (None, None, None, None)
        };

        // For segment downloads, always use the calculated segment_duration (end_time - start_time)
        // The FFmpeg probe often returns the original VOD duration instead of the actual segment duration
        let final_duration = segment_duration;
        println!("[Rust] Final segment duration: {} (probed: {:?}, using calculated: {})", final_duration, probed_duration, segment_duration);

        println!("[Rust] Segment download task completed successfully");
        Ok(DownloadResult {
            download_id: download_id_clone,
            success: true,
            file_path: Some(video_path.to_string_lossy().to_string()),
            thumbnail_path: thumbnail_path_str,
            duration: Some(final_duration),
            width,
            height,
            codec,
            file_size: Some(file_size),
            error: None,
        })
    }).await;

    println!("[Rust] Async segment download task completed");

    cleanup_download();

    println!("[Rust] Processing segment download result...");
    match result {
        Ok(Ok(download_result)) => {
            println!(
                "[Rust] Segment download successful! File: {:?}",
                download_result.file_path
            );

            // Send final progress
            println!("[Rust] Sending segment completion progress (100%)");
            let progress_result = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 100.0,
                    current_time: None,
                    total_time: None,
                    status: "Segment download completed!".to_string(),
                },
            );

            if let Err(e) = progress_result {
                println!("[Rust] Failed to send segment completion progress: {}", e);
            }

            // Send completion event
            println!("[Rust] Sending segment completion event...");
            let completion_result = app.emit("download-complete", download_result);
            if let Err(e) = completion_result {
                println!("[Rust] Failed to send segment completion event: {}", e);
            } else {
                println!("[Rust] Segment completion event sent successfully");
            }

            Ok(())
        }
        Ok(Err(e)) => {
            let error_msg = format!("Segment download failed: {}", e);
            println!("[Rust] Segment download failed: {}", error_msg);

            // Send error progress
            let _ = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 0.0,
                    current_time: None,
                    total_time: None,
                    status: error_msg.clone(),
                },
            );

            // Send error event
            let _ = app.emit(
                "download-complete",
                DownloadResult {
                    download_id,
                    success: false,
                    file_path: None,
                    thumbnail_path: None,
                    duration: None,
                    width: None,
                    height: None,
                    codec: None,
                    file_size: None,
                    error: Some(error_msg),
                },
            );

            Err(e)
        }
        Err(e) => {
            let error_msg = format!("Segment download task failed: {}", e);
            println!("[Rust] Segment download task failed: {}", error_msg);

            // Send error progress
            let _ = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 0.0,
                    current_time: None,
                    total_time: None,
                    status: error_msg.clone(),
                },
            );

            // Send error event
            let _ = app.emit(
                "download-complete",
                DownloadResult {
                    download_id,
                    success: false,
                    file_path: None,
                    thumbnail_path: None,
                    duration: None,
                    width: None,
                    height: None,
                    codec: None,
                    file_size: None,
                    error: Some(error_msg),
                },
            );

            Err(format!("Segment download task failed: {}", e))
        }
    }
}

/// Returns stream duration in seconds via yt-dlp, matching what `download_kick_vod` uses for
/// progress. The VOD list from Kick/RapidAPI often uses a separate metadata field and can
/// differ by several minutes from the actual IVS/HLS length.
#[tauri::command]
pub async fn probe_kick_vod_duration(video_url: String) -> Result<f64, String> {
    let ytdlp_path = resolve_kick_ytdlp_binary()?;
    let duration_output = no_window(
        tokio::process::Command::new(&ytdlp_path)
            .arg("--print")
            .arg("duration")
            .arg("--no-warnings")
            .arg("--impersonate")
            .arg("chrome")
            .arg(&video_url),
    )
    .output()
    .await
    .map_err(|e| format!("Failed to probe Kick VOD duration: {}", e))?;

    if !duration_output.status.success() {
        let stderr = String::from_utf8_lossy(&duration_output.stderr);
        return Err(format!(
            "yt-dlp duration failed: {}",
            stderr.chars().take(400).collect::<String>()
        ));
    }

    let duration_str = String::from_utf8_lossy(&duration_output.stdout)
        .trim()
        .to_string();
    duration_str
        .parse::<f64>()
        .map_err(|_| format!("Invalid duration from yt-dlp: {duration_str:?}"))
}

fn is_kick_vod_page(url: &str) -> bool {
    reqwest::Url::parse(url).is_ok_and(|url| {
        url.scheme() == "https"
            && matches!(url.host_str(), Some("kick.com" | "www.kick.com"))
            && url.path().contains("/videos/")
    })
}

async fn kick_page_manifest(url: &str) -> Result<String, String> {
    static VIDEO_META: Lazy<regex::Regex> = Lazy::new(|| {
        regex::Regex::new(r#"(?i)<meta\s+property="og:video(?::url)?"\s+content="([^"]+)""#).unwrap()
    });
    let response = reqwest::Client::new().get(url)
        .timeout(std::time::Duration::from_secs(15))
        .send().await.and_then(|response| response.error_for_status())
        .map_err(|error| error.to_string())?;
    let html = response.text().await.map_err(|error| error.to_string())?;
    VIDEO_META.captures(&html)
        .map(|captures| captures[1].replace("&amp;", "&"))
        .filter(|value| reqwest::Url::parse(value).is_ok_and(|url| {
            url.scheme() == "https" && url.path().ends_with(".m3u8")
        }))
        .ok_or_else(|| "Kick's VOD page did not supply a playback playlist".to_string())
}

async fn resolve_kick_stream_url(ytdlp_path: &str, url: &str) -> Result<String, String> {
    if is_kick_vod_page(url) {
        match kick_page_manifest(url).await {
            Ok(manifest) => return Ok(manifest),
            Err(error) => println!("[Kick] VOD page lookup failed: {error}. Trying yt-dlp."),
        }
    }
    let url_output = no_window(
        tokio::process::Command::new(ytdlp_path)
            .arg("--get-url")
            .arg("--no-download")
            .arg("--no-warnings")
            .arg("--impersonate").arg("chrome")
            .arg("--").arg(url),
    )
    .output()
    .await
    .map_err(|e| format!("Failed to extract HLS URL: {}", e))?;

    if !url_output.status.success() {
        let stderr = String::from_utf8_lossy(&url_output.stderr);
        return Err(format!("Failed to get stream URL: {}", stderr.chars().take(300).collect::<String>()));
    }

    // yt-dlp may print multiple lines (e.g. separate A/V). FFmpeg needs a single -i argument.
    let stream_url = String::from_utf8_lossy(&url_output.stdout)
        .lines()
        .map(str::trim)
        .find(|l| !l.is_empty())
        .ok_or_else(|| "yt-dlp returned empty URL".to_string())?
        .to_string();
    Ok(stream_url)
}

#[tauri::command]
pub async fn download_kick_vod(
    app: tauri::AppHandle,
    download_id: String,
    title: String,
    video_url: String,
    channel_slug: String,
    page_url: Option<String>,
) -> Result<(), String> {
    println!("[Kick] download_kick_vod called with:");
    println!("[Kick]   download_id: {}", download_id);
    println!("[Kick]   title: {}", title);
    println!("[Kick]   video_url: {}", video_url);
    println!("[Kick]   channel_slug: {}", channel_slug);
    println!("[Kick]   page_url: {:?}", page_url);

    // Check if download already exists
    {
        let mut downloads = ACTIVE_DOWNLOADS.lock().unwrap();
        if downloads.contains_key(&download_id) {
            println!("[Kick] Download already in progress: {}", download_id);
            return Err("Download already in progress".to_string());
        }
        downloads.insert(download_id.clone(), true);
        println!("[Kick] Download registered: {}", download_id);
    }

    // Get storage paths
    println!("[Kick] Getting storage paths...");
    let paths = storage::init_storage_dirs().map_err(|e| {
        println!("[Kick] Failed to get storage paths: {}", e);
        format!("Failed to get storage paths: {}", e)
    })?;

    println!(
        "[Kick] Storage paths retrieved. Videos dir: {}",
        paths.videos.display()
    );

    // Generate filename
    let safe_title = title
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || c == '_' || c == '-' {
                c
            } else {
                '_'
            }
        })
        .collect::<String>();

    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|e| format!("Failed to get timestamp: {}", e))?
        .as_secs();

    let channel_prefix = if channel_slug.len() >= 8 {
        &channel_slug[..8]
    } else {
        &channel_slug
    };
    let filename = format!("kick_{}_{}_{}.mp4", channel_prefix, safe_title, timestamp);
    let video_path = paths.videos.join(&filename);

    println!("[Kick] Generated filename: {}", filename);
    println!("[Kick] Full video path: {}", video_path.display());

    // Store download metadata
    {
        let mut metadata_map = DOWNLOAD_METADATA.lock().unwrap();
        metadata_map.insert(
            download_id.clone(),
            DownloadMetadata {
                output_path: Some(video_path.to_string_lossy().to_string()),
                thumbnail_path: None,
                started_at: std::time::SystemTime::now(),
                process_id: None,
            },
        );
    }

    // Send initial progress
    let progress_result = app.emit(
        "download-progress",
        DownloadProgress {
            download_id: download_id.clone(),
            progress: 0.0,
            current_time: None,
            total_time: None,
            status: "Fetching video info...".to_string(),
        },
    );

    if let Err(e) = progress_result {
        println!("[Kick] Failed to emit initial progress: {}", e);
    }

    // Clone for async block
    let app_clone = app.clone();
    let download_id_clone = download_id.clone();
    println!("[Kick] Starting async download task...");

    let (cancel_tx, mut cancel_rx) = oneshot::channel();
    {
        let mut cancellers = ACTIVE_DOWNLOAD_CANCELLERS.lock().unwrap();
        cancellers.insert(download_id.clone(), cancel_tx);
    }

    let result = tokio::spawn(async move {
        println!("[Kick] Async task started for download: {}", download_id_clone);

        let ytdlp_path = resolve_kick_ytdlp_binary()?;
        let ffmpeg_path = resolve_kick_ffmpeg_binary()?;
        let video_path_str = video_path.to_string_lossy().to_string();

        println!("[Kick] Using yt-dlp: {}", ytdlp_path);
        println!("[Kick] Using ffmpeg: {}", ffmpeg_path);

        let hls_url = match resolve_kick_stream_url(&ytdlp_path, &video_url).await {
            Ok(url) => url,
            Err(primary_error) => match page_url.as_deref().filter(|url| *url != video_url.as_str()) {
                Some(page) => resolve_kick_stream_url(&ytdlp_path, page).await
                    .map_err(|error| format!("{primary_error}. Kick VOD page: {error}"))?,
                None => return Err(primary_error),
            },
        };

        let total_duration = probe_kick_vod_duration(hls_url.clone()).await.ok();

        // Copy video, re-encode audio to AAC: most Kick issues are in the audio (TS) track; full
        // `libx264` is much slower. If this still truncates, we can add a `ReencodeVideo` fallback.
        println!("[Kick] Got HLS URL, remuxing (copy video, encode audio) — much faster than full re-encode...");

        let download_result = run_full_download_with_encoder(
            &app_clone,
            &download_id_clone,
            &hls_url,
            &video_path_str,
            total_duration,
            "copy", // not used in CopyVideoAacAudio
            FullDownloadCodecMode::CopyVideoAacAudio,
            &mut cancel_rx,
        ).await;

        // Check result
        download_result?;

        // Check for cancellation before post-processing
        if cancel_rx.try_recv().is_ok() {
            println!("[Rust] Download cancelled before post-processing");
            let _ = std::fs::remove_file(&video_path);
            return Err("Download cancelled".to_string());
        }

        println!("[Kick] Download completed successfully");

        // Get file metadata
        let metadata = match std::fs::metadata(&video_path) {
            Ok(meta) => meta,
            Err(e) => return Err(format!("Failed to get file metadata: {}", e))
        };
        let file_size = metadata.len();

        // Check for cancellation before thumbnail generation
        if cancel_rx.try_recv().is_ok() {
            println!("[Kick] Download cancelled before thumbnail generation");
            let _ = std::fs::remove_file(&video_path);
            return Err("Download cancelled".to_string());
        }

        // Generate thumbnail using hybrid approach (yt-dlp first, FFmpeg fallback)
        // Use page_url for yt-dlp if available (to get platform thumbnail), otherwise use video_url
        println!("[Kick] Generating thumbnail...");
        let thumbnail_path = paths.thumbnails.join(format!("{}_thumb.jpg", filename.replace(".mp4", "")));
        let thumbnail_source_url = page_url.as_ref().unwrap_or(&video_url);
        
        let thumbnail_path_str = match generate_thumbnail_hybrid(
            &ytdlp_path,
            &ffmpeg_path,
            thumbnail_source_url,
            &thumbnail_path,
            "00:00:05",
        ).await {
            Ok(()) => {
                println!("[Kick] Thumbnail generated: {}", thumbnail_path.display());
                Some(thumbnail_path.to_string_lossy().to_string())
            }
            Err(e) => {
                println!("[Kick] Thumbnail generation failed: {}", e);
                None
            }
        };

        // Check for cancellation before video info extraction
        if cancel_rx.try_recv().is_ok() {
            println!("[Kick] Download cancelled before video info extraction");
            let _ = std::fs::remove_file(&video_path);
            if let Some(ref thumb_path) = thumbnail_path_str {
                let _ = std::fs::remove_file(thumb_path);
            }
            return Err("Download cancelled".to_string());
        }

        // Get video dimensions, codec info, and actual duration from downloaded file
        println!("[Kick] Getting detailed video info...");
        let video_info = get_video_info(&app_clone, &video_path).await.ok();
        let (width, height, codec, actual_file_duration) = if let Some(ref info) = video_info {
            println!("[Kick] Video info - width: {}, height: {}, codec: {}, duration: {:?}", info.width, info.height, info.codec, info.duration);
            (Some(info.width), Some(info.height), Some(info.codec.clone()), info.duration)
        } else {
            println!("[Kick] Could not get video info");
            (None, None, None, None)
        };

        // Prefer the actual file duration over the estimated duration from yt-dlp
        let final_duration = actual_file_duration.or(total_duration);

        println!("[Rust] Download task completed successfully");
        Ok(DownloadResult {
            download_id: download_id_clone,
            success: true,
            file_path: Some(video_path.to_string_lossy().to_string()),
            thumbnail_path: thumbnail_path_str,
            duration: final_duration,
            width,
            height,
            codec,
            file_size: Some(file_size),
            error: None,
        })
    }).await;

    println!("[Kick] Async task completed");

    {
        let mut downloads = ACTIVE_DOWNLOADS.lock().unwrap();
        downloads.remove(&download_id);
    }

    println!("[Kick] Processing download result...");
    match result {
        Ok(Ok(download_result)) => {
            println!("[Kick] Download successful!");

            let _ = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 100.0,
                    current_time: None,
                    total_time: None,
                    status: "Download completed!".to_string(),
                },
            );

            let _ = app.emit("download-complete", download_result);

            Ok(())
        }
        Ok(Err(e)) => {
            let error_msg = format!("Download failed: {}", e);
            println!("[Rust] Download failed: {}", error_msg);

            let _ = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 0.0,
                    current_time: None,
                    total_time: None,
                    status: error_msg.clone(),
                },
            );

            let _ = app.emit(
                "download-complete",
                DownloadResult {
                    download_id,
                    success: false,
                    file_path: None,
                    thumbnail_path: None,
                    duration: None,
                    width: None,
                    height: None,
                    codec: None,
                    file_size: None,
                    error: Some(error_msg),
                },
            );

            Err(e)
        }
        Err(e) => {
            let error_msg = format!("Download task failed: {}", e);
            println!("[Rust] Download task failed: {}", error_msg);

            let _ = app.emit(
                "download-progress",
                DownloadProgress {
                    download_id: download_id.clone(),
                    progress: 0.0,
                    current_time: None,
                    total_time: None,
                    status: error_msg.clone(),
                },
            );

            let _ = app.emit(
                "download-complete",
                DownloadResult {
                    download_id,
                    success: false,
                    file_path: None,
                    thumbnail_path: None,
                    duration: None,
                    width: None,
                    height: None,
                    codec: None,
                    file_size: None,
                    error: Some(error_msg),
                },
            );

            Err(format!("Download task failed: {}", e))
        }
    }
}
