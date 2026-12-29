import type { TranscriptWord } from "../core/managers/transcript-manager";

/**
 * Filter words to a clip's segments and rebase timing.
 * For multi-segment clips, each segment's words are placed sequentially
 * in the output, matching how extract_clip concatenates segments.
 *
 * Falls back to simple start/end range if no segments provided.
 */
function filterAndRebaseWords(
	words: TranscriptWord[],
	clipStart: number | null | undefined,
	clipEnd: number | null | undefined,
	segments?: Array<{ start_time: number; end_time: number }>,
): TranscriptWord[] {
	// Segments are the accurate source, and the only one when the clip row has no times.
	if (segments && segments.length > 0) {
		const result: TranscriptWord[] = [];
		let outputOffset = 0;
		for (const seg of segments) {
			const segWords = words
				.filter((w) => w.start >= seg.start_time && w.start < seg.end_time)
				.map((w) => ({
					...w,
					start: w.start - seg.start_time + outputOffset,
					end: w.end - seg.start_time + outputOffset,
				}));
			result.push(...segWords);
			outputOffset += seg.end_time - seg.start_time;
		}
		console.log("[bridge] filterAndRebase (segments): segments=", segments.map((s) => `${s.start_time.toFixed(1)}-${s.end_time.toFixed(1)}`), "matched=", result.length);
		return result;
	}

	if (clipStart == null || clipEnd == null) return words;

	const filtered = words
		.filter((w) => w.start >= clipStart && w.start < clipEnd)
		.map((w) => ({ ...w, start: w.start - clipStart, end: w.end - clipStart }));
	console.log("[bridge] filterAndRebase: clipStart=", clipStart, "clipEnd=", clipEnd, "matched=", filtered.length,
		words.length > 0 ? `wordTimeRange=[${words[0].start.toFixed(1)}..${words[words.length - 1].end.toFixed(1)}]` : "");
	return filtered;
}

/**
 * Spoken words of a clip, or of a whole project, from whatever transcript exists.
 * For clip-based projects, filters the VOD transcript to only include the clip's
 * time range and rebases word timings to start at 0.
 *
 * Tries three strategies in order:
 * 1. Clip segment transcript_raw_json (available for previously built clips)
 * 2. Stitched VOD transcript from the transcripts table
 * 3. Raw chunked transcript chunks (fallback when stitching failed)
 */
export async function resolveTranscriptWords(
	sourceProjectId: string,
	clipTiming?: {
		sourceClipId?: string | null;
		sourceClipStartTime?: number | null;
		sourceClipEndTime?: number | null;
	},
	signal?: AbortSignal,
): Promise<TranscriptWord[]> {
	try {
		const { parseTranscriptToWords } = await import("@/utils/timelineUtils");
		signal?.throwIfAborted();
		console.log("[bridge] resolveTranscriptWords request", {
			sourceProjectId,
			sourceClipId: clipTiming?.sourceClipId ?? null,
			sourceClipStartTime: clipTiming?.sourceClipStartTime ?? null,
			sourceClipEndTime: clipTiming?.sourceClipEndTime ?? null,
		});

		// Strategy 1: Try clip segments' transcript_raw_json (available for previously built clips)
		if (clipTiming?.sourceClipId) {
			try {
				const { getClipSegmentsByClipId } = await import("@/services/database/clip-segments");
				const segments = await getClipSegmentsByClipId(clipTiming.sourceClipId);
				const segmentWords: TranscriptWord[] = [];

				for (const seg of segments) {
					if (!seg.transcript_raw_json) continue;
					const parsed = parseTranscriptToWords(seg.transcript_raw_json);
					for (const w of parsed) {
						const wa = w as any;
						segmentWords.push({
							word: wa.word || wa.text || String(wa),
							start: wa.start || wa.begin || 0,
							end: wa.end || wa.finish || 0,
							confidence: wa.confidence,
						});
					}
				}

				if (segmentWords.length > 0) {
					segmentWords.sort((a, b) => a.start - b.start);
					signal?.throwIfAborted();
					console.log("[bridge] Loaded transcript with", segmentWords.length, "words from clip segments", {
						firstWord: segmentWords[0]?.word,
						lastWord: segmentWords[segmentWords.length - 1]?.word,
					});
					return segmentWords;
				}
				console.log("[bridge] Strategy 1: no transcript_raw_json in clip segments, trying next");
			} catch (e) {
				console.log("[bridge] Strategy 1 failed:", e);
			}
		}

		// Strategy 2: Load stitched VOD transcript and filter/rebase to clip time range
		const { getTranscriptWithSegmentsByProjectId } = await import("@/services/database/transcripts");
		const { transcript } = await getTranscriptWithSegmentsByProjectId(sourceProjectId);

		if (transcript && transcript.raw_json) {
			const words = parseTranscriptToWords(transcript.raw_json);

			if (words.length > 0) {
				let transcriptWords: TranscriptWord[] = words.map((w: any) => ({
					word: w.word || w.text || String(w),
					start: w.start || w.begin || 0,
					end: w.end || w.finish || 0,
					confidence: w.confidence,
				}));

				// Load clip segments for accurate multi-segment filtering
				let clipSegments: Array<{ start_time: number; end_time: number }> | undefined;
				if (clipTiming?.sourceClipId) {
					try {
						const { getClipSegmentsByClipId } = await import("@/services/database/clip-segments");
						const segs = await getClipSegmentsByClipId(clipTiming.sourceClipId);
						if (segs.length > 0) {
							clipSegments = segs.map((s) => ({ start_time: s.start_time, end_time: s.end_time }));
						}
					} catch { /* use fallback range */ }
				}

				transcriptWords = filterAndRebaseWords(transcriptWords, clipTiming?.sourceClipStartTime, clipTiming?.sourceClipEndTime, clipSegments);

				if (transcriptWords.length > 0) {
					signal?.throwIfAborted();
					console.log("[bridge] Loaded transcript with", transcriptWords.length, "words from stitched VOD transcript", {
						firstWord: transcriptWords[0]?.word,
						lastWord: transcriptWords[transcriptWords.length - 1]?.word,
					});
					return transcriptWords;
				}
				console.log("[bridge] Strategy 2: stitched transcript had words but none in clip range");
			} else {
				console.log("[bridge] Strategy 2: stitched transcript exists but parseTranscriptToWords returned 0 words");
			}
		} else {
			console.log("[bridge] Strategy 2: no stitched transcript found for project", sourceProjectId);
		}

		// Strategy 3: Fall back to chunked transcript chunks (when stitching failed or never ran)
		try {
			const { getRawVideosByProjectId } = await import("@/services/database/raw-videos");
			const { getChunkedTranscriptByRawVideoId, getTranscriptChunks } = await import("@/services/database/chunked-transcripts");

			const rawVideos = await getRawVideosByProjectId(sourceProjectId);
			if (rawVideos.length === 0) {
				console.log("[bridge] Strategy 3: no raw videos for project", sourceProjectId);
				return [];
			}

			const chunkedTranscript = await getChunkedTranscriptByRawVideoId(rawVideos[0].id);
			if (!chunkedTranscript) {
				console.log("[bridge] Strategy 3: no chunked transcript for raw video", rawVideos[0].id);
				return [];
			}

			const chunks = await getTranscriptChunks(chunkedTranscript.id);
			if (chunks.length === 0) {
				console.log("[bridge] Strategy 3: chunked transcript has 0 chunks");
				return [];
			}

			// Stitch words from chunks with time offsets (mirrors processWithCachedChunks logic)
			const allWords: TranscriptWord[] = [];
			for (const chunk of chunks) {
				try {
					const chunkData = JSON.parse(chunk.raw_json);
					// Parse words from segments within each chunk
					if (chunkData.segments && Array.isArray(chunkData.segments)) {
						for (const seg of chunkData.segments) {
							if (seg.words && Array.isArray(seg.words)) {
								for (const w of seg.words) {
									const wordText = w.word || w.text;
									const start = w.start ?? w.startTime;
									const end = w.end ?? w.endTime;
									if (wordText && typeof start === "number" && typeof end === "number") {
										allWords.push({
											word: wordText,
											start: start + chunk.start_time,
											end: end + chunk.start_time,
											confidence: w.confidence ?? w.prob,
										});
									}
								}
							}
						}
					}
					// Also check top-level words array
					if (chunkData.words && Array.isArray(chunkData.words)) {
						for (const w of chunkData.words) {
							const wordText = w.word || w.text;
							const start = w.start ?? w.startTime;
							const end = w.end ?? w.endTime;
							if (wordText && typeof start === "number" && typeof end === "number") {
								allWords.push({
									word: wordText,
									start: start + chunk.start_time,
									end: end + chunk.start_time,
									confidence: w.confidence ?? w.prob,
								});
							}
						}
					}
				} catch {
					// Skip unparseable chunks
				}
			}

			if (allWords.length > 0) {
				allWords.sort((a, b) => a.start - b.start);
				// Deduplicate
				const unique = allWords.filter((w, i, arr) =>
					i === 0 || !(Math.abs(w.start - arr[i - 1].start) < 0.01 && w.word === arr[i - 1].word)
				);

				const finalWords = filterAndRebaseWords(unique, clipTiming?.sourceClipStartTime, clipTiming?.sourceClipEndTime);

				if (finalWords.length > 0) {
					signal?.throwIfAborted();
					console.log("[bridge] Loaded transcript with", finalWords.length, "words from chunked transcript chunks", {
						firstWord: finalWords[0]?.word,
						lastWord: finalWords[finalWords.length - 1]?.word,
					});
					return finalWords;
				}
				console.log("[bridge] Strategy 3: chunked transcript had words but none in clip range");
			} else {
				console.log("[bridge] Strategy 3: no word-level data in chunked transcript chunks");
			}
		} catch (e) {
			console.log("[bridge] Strategy 3 failed:", e);
		}
	} catch (error) {
		console.warn("[bridge] Failed to load transcript data:", error);
		// Non-fatal — user can generate transcript manually
	}
	return [];
}
