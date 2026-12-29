// Module declarations
pub mod audio_effect_renderer;
pub mod effect_renderer;
pub mod encoder;
mod font_manager;
pub mod livestream_clip;
mod orchestrator;
mod overlay_renderer;
mod subtitle;
pub mod text_renderer;
mod types;
mod framing_tracking;
pub mod video_info;
pub mod video_processor;

// Re-export public types
pub use types::*;

// Internal imports
use audio_effect_renderer::AudioEffectSettings;
use effect_renderer::ClipEffectSettings;
use once_cell::sync::Lazy;
use orchestrator::build_clip_internal_simple;
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use tauri::Emitter;
use tokio::sync::watch;

// Cancellation token for clip builds
pub type CancellationToken = watch::Receiver<bool>;

// Active clip builds tracking with cancellation senders
#[allow(clippy::type_complexity)]
static ACTIVE_CLIP_BUILDS: Lazy<Arc<Mutex<HashMap<String, watch::Sender<bool>>>>> =
    Lazy::new(|| Arc::new(Mutex::new(HashMap::new())));

/// Derive manually framed aspect-ratio variants from an already composited editor export.
/// The source export contains the complete timeline mix, so POI never falls back to raw assets.
#[tauri::command]
pub async fn build_editor_export_variants(
    app: tauri::AppHandle,
    video_path: String,
    duration: f64,
    aspect_ratios: Vec<String>,
    manual_framing_configs: HashMap<String, ManualFramingConfig>,
    quality: String,
    frame_rate: u32,
) -> Result<Vec<String>, String> {
    if duration <= 0.001 {
        return Err("Editor export duration must be greater than zero".to_string());
    }

    let source_path = std::path::Path::new(&video_path);
    let parent = source_path
        .parent()
        .ok_or_else(|| "Editor export has no parent directory".to_string())?;
    let stem = source_path
        .file_stem()
        .and_then(|value| value.to_str())
        .ok_or_else(|| "Editor export has an invalid file name".to_string())?;
    let segment = serde_json::json!({
        "start_time": 0.0,
        "end_time": duration,
    });
    let mut output_paths = Vec::with_capacity(aspect_ratios.len());

    for ratio in aspect_ratios {
        let config = manual_framing_configs
            .get(&ratio)
            .ok_or_else(|| format!("Missing manual framing configuration for {}", ratio))?;
        let ratio_suffix = ratio.replace(':', "x");
        let output_path = parent.join(format!("{}_{}.mp4", stem, ratio_suffix));

        video_processor::build_multi_region_clip(
            &app,
            &video_path,
            &output_path,
            &segment,
            config,
            &ratio,
            &quality,
            frame_rate,
            video_processor::MultiRegionAudio::Master,
            None,
            None,
        )
        .await?;

        output_paths.push(output_path.to_string_lossy().to_string());
    }

    Ok(output_paths)
}

// Build clip from segments using FFmpeg
#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub async fn build_clip_from_segments(
    app: tauri::AppHandle,
    project_id: String,
    clip_id: String,
    clip_name: String,
    video_path: String,
    segments: Vec<serde_json::Value>,
    subtitle_settings: Option<SubtitleSettings>,
    subtitle_overrides: Option<SubtitleOverrides>,
    subtitle_overlays: Option<std::collections::HashMap<String, Vec<SubtitleOverlaySettings>>>,
    transcript_words: Option<Vec<WordInfo>>,
    transcript_segments: Option<Vec<WhisperSegment>>,
    max_words: Option<usize>,
    aspect_ratios: Vec<String>,
    quality: String,
    frame_rate: u32,
    output_format: String,
    run_number: Option<u32>,
    build_number: Option<u32>,
    build_id: Option<String>,
    intro_path: Option<String>,
    intro_duration: Option<f64>,
    outro_path: Option<String>,
    outro_duration: Option<f64>,
    intro_outro_per_ratio: Option<std::collections::HashMap<String, IntroOutroPerRatioConfig>>,
    watermark_settings: Option<WatermarkSettings>,
    audio_settings: Option<AudioSettings>,
    framing_strategy: Option<FramingStrategy>,
    manual_framing_configs: Option<std::collections::HashMap<String, ManualFramingConfig>>,
    segment_framing_configs: Option<SegmentFramingConfigs>,
    video_filter_segments: Option<Vec<VideoFilterSegment>>,
    text_overlays: Option<Vec<TextOverlaySettings>>,
    stickers: Option<Vec<StickerSettings>>,
    clip_watermarks: Option<Vec<ClipWatermarkSettings>>,
    clip_effects: Option<Vec<ClipEffectSettings>>,
    audio_effects: Option<Vec<AudioEffectSettings>>,
    layout_overlays: Option<Vec<LayoutOverlaySettings>>,
    campaign_id: Option<i64>,
    campaign_branding_profile_id: Option<i64>,
    branding_type: Option<String>,
) -> Result<(), String> {
    println!("[Rust] build_clip_from_segments called with:");
    println!("[Rust]   project_id: {}", project_id);
    println!("[Rust]   clip_id: {}", clip_id);
    println!("[Rust]   clip_name: {}", clip_name);
    println!("[Rust]   video_path: {}", video_path);
    println!("[Rust]   segments count: {}", segments.len());
    println!(
        "[Rust]   subtitles enabled: {}",
        subtitle_settings
            .as_ref()
            .map(|s| s.enabled)
            .unwrap_or(false)
    );
    println!(
        "[Rust]   subtitle_overrides: {:?}",
        subtitle_overrides
            .as_ref()
            .map(|o| o.keys().collect::<Vec<_>>())
    );
    println!(
        "[Rust]   subtitle_overlays: {} aspect ratios with {} total frames",
        subtitle_overlays.as_ref().map(|o| o.len()).unwrap_or(0),
        subtitle_overlays.as_ref().map(|o| o.values().map(|v| v.len()).sum::<usize>()).unwrap_or(0)
    );
    println!("[Rust]   max words: {}", max_words.unwrap_or(0));
    println!("[Rust]   aspect_ratios: {:?}", aspect_ratios);
    println!("[Rust]   quality: {}", quality);
    println!("[Rust]   frame_rate: {}", frame_rate);
    println!("[Rust]   output_format: {}", output_format);
    println!("[Rust]   run_number: {:?}", run_number);
    println!("[Rust]   build_number: {:?}", build_number);
    println!("[Rust]   build_id: {:?}", build_id);
    println!("[Rust]   intro_path: {:?}", intro_path);
    println!("[Rust]   outro_path: {:?}", outro_path);
    println!(
        "[Rust]   intro_outro_per_ratio: {:?}",
        intro_outro_per_ratio
            .as_ref()
            .map(|m| m.keys().collect::<Vec<_>>())
    );
    println!(
        "[Rust]   watermark enabled: {}",
        watermark_settings
            .as_ref()
            .map(|w| w.enabled)
            .unwrap_or(false)
    );
    if let Some(ref wm) = watermark_settings {
        println!("[Rust]   watermark file_path: {}", wm.file_path);
        println!(
            "[Rust]   watermark width: {:?}, height: {:?}",
            wm.width, wm.height
        );
    }
    println!("[Rust]   audio settings: {:?}", audio_settings);
    println!(
        "[Rust]   framing_strategy: {:?}",
        framing_strategy.as_ref().map(|s| &s.mode)
    );
    println!(
        "[Rust]   video_filter_segments count: {}",
        video_filter_segments.as_ref().map(|v| v.len()).unwrap_or(0)
    );
    println!(
        "[Rust]   text_overlays count: {}",
        text_overlays.as_ref().map(|v| v.len()).unwrap_or(0)
    );
    println!(
        "[Rust]   stickers count: {}",
        stickers.as_ref().map(|v| v.len()).unwrap_or(0)
    );
    println!(
        "[Rust]   clip_watermarks count: {}",
        clip_watermarks.as_ref().map(|v| v.len()).unwrap_or(0)
    );
    println!(
        "[Rust]   clip_effects count: {}",
        clip_effects.as_ref().map(|v| v.len()).unwrap_or(0)
    );
    println!(
        "[Rust]   audio_effects count: {}",
        audio_effects.as_ref().map(|v| v.len()).unwrap_or(0)
    );
    println!(
        "[Rust]   segment_framing_configs: {:?}",
        segment_framing_configs
            .as_ref()
            .map(|c| c.keys().collect::<Vec<_>>())
    );
    // Debug: Show manual framing config details
    if let Some(ref configs) = manual_framing_configs {
        for (ratio, cfg) in configs {
            println!(
                "[Rust]   manual_framing_config[{}]: source_frame_mode={:?}, blur_enabled={:?}, blur_amount={:?}, regions={}, source_transform={:?}",
                ratio,
                cfg.source_frame_mode,
                cfg.blur_enabled,
                cfg.blur_amount,
                cfg.regions.len(),
                cfg.source_transform
            );
        }
    }
    println!(
        "[Rust]   layout_overlays count: {}",
        layout_overlays.as_ref().map(|v| v.len()).unwrap_or(0)
    );
    println!("[Rust]   campaign_id: {:?}", campaign_id);
    println!("[Rust]   campaign_branding_profile_id: {:?}", campaign_branding_profile_id);
    println!("[Rust]   branding_type: {:?}", branding_type);

    // Track active build by build_id (allows multiple concurrent builds for same clip
    // when building for multiple org/campaign targets)
    let build_key = build_id.clone().unwrap_or_else(|| clip_id.clone());
    let cancel_rx = {
        let mut active_builds = ACTIVE_CLIP_BUILDS.lock().unwrap();
        if active_builds.contains_key(&build_key) {
            return Err(format!("Build {} is already running", build_key));
        }
        let (cancel_tx, cancel_rx) = watch::channel(false);
        active_builds.insert(build_key.clone(), cancel_tx);
        cancel_rx
    };
    let build_key_clone = build_key.clone();

    // Clone app handle for use in async block
    let app_clone = app.clone();
    let clip_id_clone = clip_id.clone();
    let clip_name_clone = clip_name.clone();
    let project_id_clone = project_id.clone();
    let video_path_clone = video_path.clone();
    let segments_clone = segments.clone();
    let subtitle_settings_clone = subtitle_settings.clone();
    let subtitle_overrides_clone = subtitle_overrides.clone();
    let subtitle_overlays_clone = subtitle_overlays.clone();
    let transcript_words_clone = transcript_words.clone();
    let transcript_segments_clone = transcript_segments.clone();
    let aspect_ratios_clone = aspect_ratios.clone();
    let quality_clone = quality.clone();
    let output_format_clone = output_format.clone();
    let intro_path_clone = intro_path.clone();
    let outro_path_clone = outro_path.clone();
    let intro_outro_per_ratio_clone = intro_outro_per_ratio.clone();
    let watermark_settings_clone = watermark_settings.clone();
    let audio_settings_clone = audio_settings.clone();
    let build_id_clone = build_id.clone();
    let framing_strategy_clone = framing_strategy.clone();
    let manual_framing_configs_clone = manual_framing_configs.clone();
    let video_filter_segments_clone = video_filter_segments.clone();
    let text_overlays_clone = text_overlays.clone();
    let stickers_clone = stickers.clone();
    let clip_watermarks_clone = clip_watermarks.clone();
    let clip_effects_clone = clip_effects.clone();
    let audio_effects_clone = audio_effects.clone();
    let segment_framing_configs_clone = segment_framing_configs.clone();
    let layout_overlays_clone = layout_overlays.clone();
    let campaign_id_clone = campaign_id;
    let campaign_branding_profile_id_clone = campaign_branding_profile_id;
    let branding_type_clone = branding_type.clone();

    // Send initial progress
    let _ = app.emit(
        "clip-build-progress",
        ClipBuildProgress {
            clip_id: clip_id.clone(),
            project_id: project_id.clone(),
            progress: 0.0,
            stage: "initializing".to_string(),
            message: "Starting clip build...".to_string(),
            error: None,
        },
    );

    // Use tokio::spawn for background processing (following the download pattern)
    tokio::spawn(async move {
        println!(
            "[Rust] Async task started for clip build: {}",
            clip_id_clone
        );

        let build_result = match build_clip_internal_simple(
            &app_clone,
            &project_id_clone,
            &clip_id_clone,
            &clip_name_clone,
            &video_path_clone,
            &segments_clone,
            subtitle_settings_clone,
            subtitle_overrides_clone,
            subtitle_overlays_clone,
            transcript_words_clone,
            transcript_segments_clone,
            max_words,
            &aspect_ratios_clone,
            &quality_clone,
            frame_rate,
            &output_format_clone,
            run_number,
            build_number,
            build_id_clone.clone(),
            intro_path_clone.as_deref(),
            intro_duration,
            outro_path_clone.as_deref(),
            outro_duration,
            intro_outro_per_ratio_clone.as_ref(),
            watermark_settings_clone,
            audio_settings_clone,
            framing_strategy_clone,
            manual_framing_configs_clone,
            segment_framing_configs_clone,
            video_filter_segments_clone,
            text_overlays_clone,
            stickers_clone,
            clip_watermarks_clone,
            clip_effects_clone,
            audio_effects_clone,
            layout_overlays_clone,
            campaign_id_clone,
            campaign_branding_profile_id_clone,
            branding_type_clone,
            cancel_rx,
        )
        .await
        {
            Ok(result) => {
                println!(
                    "[Rust] Clip build completed successfully for: {}",
                    clip_id_clone
                );
                result
            }
            Err(e) => {
                // Check if this was a cancellation
                let is_cancelled = e.contains("cancelled") || e.contains("Cancelled");
                if is_cancelled {
                    println!("[Rust] Clip build was cancelled: {}", clip_id_clone);
                    // Emit cancellation event
                    let _ = app_clone.emit(
                        "clip-build-progress",
                        ClipBuildProgress {
                            clip_id: clip_id_clone.clone(),
                            project_id: project_id_clone.clone(),
                            progress: 0.0,
                            stage: "cancelled".to_string(),
                            message: "Build cancelled by user".to_string(),
                            error: None,
                        },
                    );
                }

                println!("[Rust] Clip build failed with error: {}", e);
                ClipBuildResult {
                    clip_id: clip_id_clone.clone(),
                    project_id: project_id_clone.clone(),
                    build_id: build_id_clone.clone(),
                    success: false,
                    output_path: None,
                    all_output_paths: Vec::new(),
                    thumbnail_path: None,
                    duration: None,
                    file_size: None,
                    error: if is_cancelled {
                        Some("Cancelled by user".to_string())
                    } else {
                        Some(e)
                    },
                }
            }
        };

        // Clean up active build tracking
        {
            let mut active_builds = ACTIVE_CLIP_BUILDS.lock().unwrap();
            active_builds.remove(&build_key_clone);
            println!("[Rust] Removed from active builds: {}", build_key_clone);
        }

        // Emit completion event
        println!("[Rust] About to emit clip-build-complete event...");
        let emit_result = app_clone.emit("clip-build-complete", &build_result);
        match emit_result {
            Ok(_) => println!("[Rust] clip-build-complete event emitted successfully"),
            Err(e) => println!("[Rust] Failed to emit clip-build-complete event: {}", e),
        }
    });

    Ok(())
}

// Cancel clip build — cancels all active builds for the given clip_id
// (build keys may be build_ids, so we check if any key matches the clip_id
// or if the clip_id itself is a key for legacy builds without build_id)
#[tauri::command]
pub async fn cancel_clip_build(clip_id: String) -> Result<bool, String> {
    println!("[Rust] Canceling clip build: {}", clip_id);
    let active_builds = ACTIVE_CLIP_BUILDS.lock().unwrap();
    
    // Try exact match first (legacy: key is clip_id)
    if let Some(cancel_tx) = active_builds.get(&clip_id) {
        if let Err(e) = cancel_tx.send(true) {
            println!("[Rust] Failed to send cancel signal: {}", e);
            return Err(format!("Failed to cancel: {}", e));
        }
        println!("[Rust] Cancel signal sent for clip: {}", clip_id);
        return Ok(true);
    }
    
    // Cancel all builds (keys are build_ids, we cancel everything)
    let mut cancelled = false;
    for (key, cancel_tx) in active_builds.iter() {
        if let Err(e) = cancel_tx.send(true) {
            println!("[Rust] Failed to send cancel signal for {}: {}", key, e);
        } else {
            println!("[Rust] Cancel signal sent for build: {}", key);
            cancelled = true;
        }
    }
    
    if !cancelled {
        println!("[Rust] No active build found for clip: {}", clip_id);
    }
    Ok(cancelled)
}

// Check if clip build is active
#[tauri::command]
pub async fn is_clip_build_active(clip_id: String) -> Result<bool, String> {
    let active_builds = ACTIVE_CLIP_BUILDS.lock().unwrap();
    // Check both exact match and if any build is active
    Ok(active_builds.contains_key(&clip_id) || !active_builds.is_empty())
}

// Helper function to check if a build has been cancelled
pub fn is_build_cancelled(cancel_rx: &CancellationToken) -> bool {
    *cancel_rx.borrow()
}

/// Save a pre-rendered subtitle overlay PNG to a temp file for FFmpeg compositing.
/// The frontend renders subtitles with all effects (borders, shadows, highlights)
/// to a transparent PNG on canvas, then passes the bytes here to save to disk.
/// Returns the absolute path to the saved PNG file.
#[tauri::command]
pub async fn save_subtitle_overlay_png(
    png_bytes: Vec<u8>,
    aspect_ratio: String,
    frame_index: usize,
) -> Result<String, String> {
    let temp_dir = std::env::temp_dir().join("clippster_subtitle_overlays");
    std::fs::create_dir_all(&temp_dir).map_err(|e| format!("Failed to create temp dir: {}", e))?;

    let file_name = format!("subtitle_{}_{}.png", aspect_ratio, frame_index);
    let file_path = temp_dir.join(&file_name);

    std::fs::write(&file_path, &png_bytes)
        .map_err(|e| format!("Failed to write subtitle overlay PNG: {}", e))?;

    println!(
        "[Rust] Saved subtitle overlay PNG: {} ({} bytes)",
        file_path.display(),
        png_bytes.len()
    );

    Ok(file_path.to_string_lossy().to_string())
}
