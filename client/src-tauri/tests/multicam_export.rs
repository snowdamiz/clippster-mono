#![cfg(target_os = "windows")]

#[allow(dead_code)]
#[path = "../src/video_editor_export.rs"]
mod video_editor_export;

mod export_test {
    use serde_json::json;
    use std::process::Command;

    // Run with the packaged FFmpeg sidecars and a desktop runtime.
    #[test]
    #[ignore = "requires Windows desktop runtime and FFmpeg sidecars"]
    fn native_export() {
        let app = tauri::Builder::default()
            .any_thread()
            .plugin(tauri_plugin_shell::init())
            .build(tauri::generate_context!())
            .unwrap();
        let out = std::env::current_dir()
            .unwrap()
            .join("target")
            .join("multicam-export-test");
        std::fs::create_dir_all(&out).unwrap();
        let bin = std::env::current_exe()
            .unwrap()
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .join("ffmpeg.exe");
        let ffmpeg = |args: &[&str]| {
            let res = Command::new(&bin)
                .args(["-loglevel", "error", "-y"])
                .args(args)
                .output()
                .unwrap();
            assert!(
                res.status.success(),
                "{}",
                String::from_utf8_lossy(&res.stderr)
            );
            res.stdout
        };
        let mut sources = Vec::new();
        for i in 0..16 {
            let path = out.join(format!("camera {i}.mp4"));
            ffmpeg(&[
                "-f",
                "lavfi",
                "-i",
                &format!("testsrc2=size=640x360:rate=30,hue=h={}", i * 22),
                "-f",
                "lavfi",
                "-i",
                &format!("sine=frequency={}:sample_rate=48000", 400 + i * 100),
                "-t",
                "5",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-c:a",
                "aac",
                "-timecode",
                "01:00:00:00",
                path.to_str().unwrap(),
            ]);
            sources.push(json!({"source_path":path,"start_time":i as f64/4.,"end_time":(i+1) as f64/4.,"trim_start":0.5+i as f64/4.,"is_muted":true,"track_is_main":true}));
        }
        let dest = out.join("export.mp4");
        let config = json!({"video_sources":sources,"audio_tracks":[{"file_path":sources[0]["source_path"],"start_time":0.,"end_time":4.,"trim_start":0.5,"volume":1.,"is_muted":false}],"text_overlays":[],"sticker_overlays":[],"output_path":dest,"total_duration":4.,"fps":30,"width":640,"height":360,"export_quality":"very_high"});
        tauri::async_runtime::block_on(crate::video_editor_export::export_video_editor_project(
            app.handle().clone(),
            serde_json::from_value(config.clone()).unwrap(),
        ))
        .unwrap();
        let frames = ffmpeg(&[
            "-i",
            dest.to_str().unwrap(),
            "-vf",
            "scale=16:9",
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "-",
        ]);
        assert_eq!(frames.len(), 120 * 16 * 9 * 3);
        const SIZE: usize = 16 * 9 * 3;
        let reference: Vec<_> = (0..16)
            .map(|i| {
                ffmpeg(&[
                    "-i",
                    out.join(format!("camera {i}.mp4")).to_str().unwrap(),
                    "-vf",
                    "scale=16:9",
                    "-pix_fmt",
                    "rgb24",
                    "-f",
                    "rawvideo",
                    "-",
                ])
            })
            .collect();
        for (n, frame) in frames.chunks_exact(SIZE).enumerate() {
            let from = (n + 15) * SIZE;
            let error = |i: usize| {
                frame
                    .iter()
                    .zip(&reference[i][from..from + SIZE])
                    .map(|(x, y)| u32::from(x.abs_diff(*y)))
                    .sum::<u32>()
            };
            let expected = n * 16 / 120;
            assert_eq!(
                (0..16).min_by_key(|i| error(*i)),
                Some(expected),
                "wrong camera at frame {n}"
            );
            assert!(
                error(expected) < 3 * SIZE as u32,
                "frame {n} differs from source"
            );
        }
        let verify_audio = |path: &std::path::Path, follow: bool| {
            let raw = ffmpeg(&[
                "-i",
                path.to_str().unwrap(),
                "-vn",
                "-ac",
                "1",
                "-ar",
                "48000",
                "-f",
                "f32le",
                "-",
            ]);
            let audio: Vec<_> = raw
                .chunks_exact(4)
                .map(|v| f32::from_le_bytes(v.try_into().unwrap()) as f64)
                .collect();
            assert!(audio.len().abs_diff(192000) < 1024);
            for i in 0..16 {
                let block = &audio[i * 12000 + 1200..i * 12000 + 10800];
                let crossings = block
                    .windows(2)
                    .filter(|pair| pair[0] < 0. && pair[1] >= 0.)
                    .count();
                let expected = if follow { 400 + 100 * i } else { 400 };
                assert!(
                    (crossings * 5).abs_diff(expected) <= 5,
                    "shot {i}: expected {expected} Hz, got {} Hz",
                    crossings * 5
                );
            }
        };
        verify_audio(&dest, false);
        let follow = out.join("follow.mp4");
        let mut switched = config;
        switched["output_path"] = json!(follow);
        switched["audio_tracks"] = json!([]);
        for shot in switched["video_sources"].as_array_mut().unwrap() {
            shot["is_muted"] = json!(false);
        }
        tauri::async_runtime::block_on(crate::video_editor_export::export_video_editor_project(
            app.handle().clone(),
            serde_json::from_value(switched).unwrap(),
        ))
        .unwrap();
        verify_audio(&follow, true);
        // Split each shot into three: same program, 48 cuts but only 16 inputs.
        let mut repeated = json!({"multicam":true,"text_overlays":[],"sticker_overlays":[],"audio_tracks":[],
            "fps":30,"width":640,"height":360,"total_duration":4.0,"export_quality":"very_high"});
        let mut cuts = Vec::new();
        for i in 0..48 {
            let mut shot = sources[i / 3].clone();
            shot["is_muted"] = json!(false);
            shot["start_time"] = json!(i as f64 / 12.);
            shot["end_time"] = json!((i + 1) as f64 / 12.);
            shot["trim_start"] = json!(0.5 + i as f64 / 12.);
            cuts.push(shot);
        }
        repeated["video_sources"] = json!(cuts);
        for audio in [true, false] {
            let target = out.join(format!("repeated-{audio}.mp4"));
            repeated["include_audio"] = json!(audio);
            repeated["output_path"] = json!(target);
            tauri::async_runtime::block_on(
                crate::video_editor_export::export_video_editor_project(
                    app.handle().clone(),
                    serde_json::from_value(repeated.clone()).unwrap(),
                ),
            )
            .unwrap();
            if audio {
                verify_audio(&target, true);
            }
            let rendered = ffmpeg(&[
                "-i",
                target.to_str().unwrap(),
                "-vf",
                "scale=16:9",
                "-pix_fmt",
                "rgb24",
                "-f",
                "rawvideo",
                "-",
            ]);
            assert_eq!(rendered.len(), frames.len());
            for (n, frame) in rendered.chunks_exact(SIZE).enumerate() {
                let from = (n + 15) * SIZE;
                let expected = &reference[n * 16 / 120][from..from + SIZE];
                assert!(
                    frame
                        .iter()
                        .zip(expected)
                        .map(|(x, y)| u32::from(x.abs_diff(*y)))
                        .sum::<u32>()
                        < 3 * SIZE as u32,
                    "wrong camera at frame {n}"
                );
            }
        }
        // Exercise the Windows long-command path with an actual 2,400-cut
        // native render. Constant grayscale values make every frame verifiable.
        let mut paths = Vec::new();
        for i in 0..16 {
            let path = out.join(format!("stress-{i}.mp4"));
            let value = i * 16 + 8;
            ffmpeg(&[
                "-f",
                "lavfi",
                "-i",
                &format!("color=c=0x{value:02x}{value:02x}{value:02x}:s=160x90:r=30"),
                "-t",
                "80",
                "-c:v",
                "libx264",
                "-preset",
                "ultrafast",
                "-crf",
                "0",
                path.to_str().unwrap(),
            ]);
            paths.push(path);
        }
        let target = out.join("stress.mp4");
        let decisions: Vec<_> = (0..2400)
            .map(|i| {
                json!({
                    "source_path":paths[i%16],"start_time":i as f64/30.,
                    "end_time":(i+1) as f64/30.,"trim_start":i as f64/30.,
                    "is_muted":true,"track_is_main":true
                })
            })
            .collect();
        let stress = json!({"video_sources":decisions,"multicam":true,"text_overlays":[],"sticker_overlays":[],"audio_tracks":[],
            "fps":30,"width":160,"height":90,"total_duration":80.0,"include_audio":false,"output_path":target});
        tauri::async_runtime::block_on(crate::video_editor_export::export_video_editor_project(
            app.handle().clone(),
            serde_json::from_value(stress).unwrap(),
        ))
        .unwrap();
        let decoded = ffmpeg(&[
            "-i",
            target.to_str().unwrap(),
            "-vf",
            "scale=1:1",
            "-pix_fmt",
            "gray",
            "-f",
            "rawvideo",
            "-",
        ]);
        assert_eq!(decoded.len(), 2400);
        for (i, value) in decoded.iter().enumerate() {
            assert!(
                value.abs_diff((i % 16) as u8 * 16 + 8) <= 4,
                "wrong source at frame {i}: {value}"
            );
        }
        // UHD program with mixed source sizes and rates. The second camera
        // has no microphone, so its interval must be silent in follow mode.
        let mut shots = Vec::new();
        for (i, (size, rate, color)) in [
            ("3840x2160", 24, "red"),
            ("1920x1080", 60, "lime"),
            ("1280x720", 30, "blue"),
        ]
        .into_iter()
        .enumerate()
        {
            let path = out.join(format!("mixed-{i}.mp4"));
            let pattern = format!(
                "color=c={color}:s={size}:r={rate},drawbox=x=10:y=10:w=100:h=100:c=white:t=fill"
            );
            let mut args = vec!["-f", "lavfi", "-i", &pattern];
            if i != 1 {
                args.extend([
                    "-f",
                    "lavfi",
                    "-i",
                    "sine=frequency=440:sample_rate=48000",
                    "-c:a",
                    "aac",
                ]);
            }
            args.extend([
                "-t",
                "4",
                "-c:v",
                "libx264",
                "-threads",
                "4",
                "-preset",
                "ultrafast",
                path.to_str().unwrap(),
            ]);
            ffmpeg(&args);
            shots.push(
                json!({"source_path":path,"start_time":i as f64,"end_time":(i+1) as f64,
              "trim_start":0.5+i as f64,"track_is_main":true,"is_muted":false}),
            );
        }
        let mixed = out.join("mixed-uhd.mp4");
        let config = json!({"video_sources":shots,"multicam":true,"text_overlays":[],"sticker_overlays":[],"audio_tracks":[],
            "fps":30,"width":3840,"height":2160,"total_duration":3.0,"output_path":mixed,"export_quality":"very_high"});
        tauri::async_runtime::block_on(crate::video_editor_export::export_video_editor_project(
            app.handle().clone(),
            serde_json::from_value(config).unwrap(),
        ))
        .unwrap();
        let decoded = ffmpeg(&[
            "-i",
            mixed.to_str().unwrap(),
            "-vf",
            "scale=16:9",
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "-",
        ]);
        assert_eq!(decoded.len(), 90 * SIZE);
        for (i, frame) in decoded.chunks_exact(SIZE).enumerate() {
            assert!(
                frame[SIZE - 3 + i / 30] > 230,
                "wrong UHD camera at frame {i}"
            );
        }
        let audio = ffmpeg(&[
            "-i",
            mixed.to_str().unwrap(),
            "-vn",
            "-ac",
            "1",
            "-ar",
            "48000",
            "-f",
            "f32le",
            "-",
        ]);
        for i in 0..3 {
            let max = audio[(i * 48000 + 4800) * 4..(i * 48000 + 43200) * 4]
                .chunks_exact(4)
                .map(|v| f32::from_le_bytes(v.try_into().unwrap()).abs())
                .fold(0., f32::max);
            if i == 1 {
                assert!(max < 0.001)
            } else {
                assert!(max > 0.04)
            }
        }
    }
}
