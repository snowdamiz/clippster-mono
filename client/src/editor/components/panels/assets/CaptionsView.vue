<script setup lang="ts">
import { translateCaptionLines, type CaptionOutputLanguage } from "../../../lib/translate-captions";
import { ref, computed } from "vue";
import { useEditor } from "../../../composables/useEditor";
import { useCaptionGeneration } from "../../../composables/useCaptionGeneration";
import { CAPTION_PRESETS, getPresetById } from "../../../constants/caption-constants";
import type { CaptionPreset } from "../../../constants/caption-constants";
import type { CaptionPresetId } from "../../../types/timeline";
import {
	captionLinesFromWords,
	captionStyleFromPreset,
	removeCaptionTracks,
	replaceCaptions,
	restyleCaptions,
} from "../../../lib/timeline-captions";
import { UpdateCaptionTracksCommand } from "../../../lib/commands";
import type { CaptionWord } from "../../../types/timeline";
import {
	collectTimelineSpeechElements,
	transcribeTimelineSpeechElements,
} from "../../../lib/transcribe-timeline-audio";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Captions, SearchX, Trash2 } from "lucide-vue-next";
import AssetGrid from "../shared/AssetGrid.vue";
import AssetTile from "../shared/AssetTile.vue";
import PanelSearchBar from "./PanelSearchBar.vue";

const { editor } = useEditor({ subscribe: false });
const { isProcessing, processingStep, error } = useCaptionGeneration();

const selectedPresetId = ref<CaptionPresetId>("karaoke");
const searchQuery = ref("");
const outputLanguage = ref<CaptionOutputLanguage>("original");

const selectedPreset = computed(() => getPresetById(selectedPresetId.value));

const filteredPresets = computed(() => {
	const q = searchQuery.value.trim().toLowerCase();
	if (!q) return CAPTION_PRESETS;
	return CAPTION_PRESETS.filter((p) => p.name.toLowerCase().includes(q));
});

const hasCaptionTrack = computed(() => {
	return editor.timeline.getTracks().some((t) => t.type === "caption");
});

const hasTranscriptWords = computed(() => {
	return editor.transcript.getWords().length > 0;
});

function getPreviewStyle(preset: CaptionPreset): Record<string, string> {
	const style: Record<string, string> = {
		color: preset.color === "transparent" ? (preset.stroke?.color || "#FFFFFF") : preset.color,
		fontFamily: preset.fontFamily,
		fontWeight: String(preset.fontWeight),
		fontStyle: preset.fontStyle || "normal",
		letterSpacing: preset.letterSpacing + "px",
		fontSize: "12px",
		lineHeight: "1.2",
	};

	if (preset.backgroundColor && preset.backgroundColor !== "transparent") {
		style.backgroundColor = preset.backgroundColor;
		style.padding = "1px 5px";
		style.borderRadius = "3px";
	}

	const shadows: string[] = [];
	if (preset.stroke) {
		shadows.push(
			`-1px -1px 0 ${preset.stroke.color}`,
			`1px -1px 0 ${preset.stroke.color}`,
			`-1px 1px 0 ${preset.stroke.color}`,
			`1px 1px 0 ${preset.stroke.color}`,
		);
	}
	if (preset.shadow) {
		shadows.push(`${preset.shadow.offsetX}px ${preset.shadow.offsetY}px ${preset.shadow.blur}px ${preset.shadow.color}`);
	}
	if (preset.glow) {
		shadows.push(`0 0 ${preset.glow.intensity}px ${preset.glow.color}`);
	}
	if (shadows.length) style.textShadow = shadows.join(", ");

	if (preset.gradient?.enabled && preset.gradient.colors) {
		style.background = `linear-gradient(${preset.gradient.angle || 135}deg, ${preset.gradient.colors[0]}, ${preset.gradient.colors[1]})`;
		style.webkitBackgroundClip = "text";
		style.webkitTextFillColor = "transparent";
		style.backgroundClip = "text";
		delete style.color;
	}

	return style;
}

function getHighlightStyle(preset: CaptionPreset): Record<string, string> {
	if (preset.highlightStyle === "none") return getPreviewStyle(preset);
	return { ...getPreviewStyle(preset), color: preset.highlightColor };
}

function applyPreset(preset: CaptionPreset) {
	selectedPresetId.value = preset.id;

	editor.command.execute({
		command: new UpdateCaptionTracksCommand((tracks) => restyleCaptions(tracks, captionStyleFromPreset(preset))),
	});
}

async function generateCaptionElements(words: CaptionWord[], projectId: string, target: CaptionOutputLanguage) {
	if (words.length === 0) {
		error.value = "No words found in transcript data.";
		return;
	}

	const translated = target !== "original";
	const preset = selectedPreset.value;
	const style = captionStyleFromPreset(preset);
	if (translated) {
		// Translated words have no timing of their own, so nothing can light up in sync.
		style.highlightStyle = "none";
		style.maxWordsPerLine = 7;
		if (preset.color === "transparent") style.color = preset.highlightColor;
	}
	const lines = captionLinesFromWords(words, translated ? 10 : preset.maxWordsPerLine);
	const result = target === "original" ? lines : await translateCaptionLines(lines, target, (message) => {
		processingStep.value = message;
	});
	if (editor.project.getActive()?.metadata.id !== projectId) return;

	editor.command.execute({
		command: new UpdateCaptionTracksCommand((tracks) => replaceCaptions({ tracks, lines: result, style })),
	});
	error.value = null;
}

async function handleGenerateSubtitles() {
	if (isProcessing.value) return;

	try {
		isProcessing.value = true;
		error.value = null;

		const activeProject = editor.project.getActive();
		if (!activeProject) {
			error.value = "No active project.";
			return;
		}
		const projectId = activeProject.metadata.id;
		const target = outputLanguage.value;

		// Reuse transcript already loaded in the editor (Transcript tab / project import)
		const existingWords = editor.transcript.getWords();
		if (existingWords.length > 0) {
			processingStep.value = "Using existing transcript…";
			const captionWords: CaptionWord[] = existingWords.map((w) => ({
				word: w.word,
				start: w.start,
				end: w.end,
				confidence: w.confidence,
			}));
			await generateCaptionElements(captionWords, projectId, target);
			return;
		}

		processingStep.value = "Collecting audio from timeline…";
		const speechElements = collectTimelineSpeechElements(editor);
		if (speechElements.length === 0) {
			error.value = "No video or audio tracks found on the timeline.";
			return;
		}

		const allWords = await transcribeTimelineSpeechElements(
			speechElements,
			projectId,
			(step) => {
				processingStep.value = step;
			},
		);

		if (allWords.length === 0) {
			error.value = "Transcription returned no words. Check that the video has speech audio.";
			return;
		}

		processingStep.value = `Found ${allWords.length} words. Generating captions…`;
		await generateCaptionElements(allWords, projectId, target);
	} catch (err) {
		console.error("[CaptionsView] Failed to generate subtitles:", err);
		error.value = err instanceof Error ? err.message : "An unexpected error occurred";
	} finally {
		isProcessing.value = false;
		processingStep.value = "";
	}
}

function handleRemoveCaptions() {
	editor.command.execute({ command: new UpdateCaptionTracksCommand(removeCaptionTracks) });
}
</script>

<template>
	<div class="flex h-full flex-col overflow-hidden">
		<PanelSearchBar v-model="searchQuery" placeholder="Search caption styles…" />

		<!-- Scrollable preset grid -->
		<div class="min-h-0 flex-1 overflow-y-auto p-3">
			<EmptyState
				v-if="filteredPresets.length === 0"
				size="sm"
				:icon="SearchX"
				title="No styles found"
				description="Try a different search term."
			/>

			<AssetGrid v-else :min="88">
				<AssetTile
					v-for="preset in filteredPresets"
					:key="preset.id"
					:label="preset.name"
					:selected="selectedPresetId === preset.id"
					aspect="16/10"
					class="active:scale-[0.98]"
					@click="applyPreset(preset)"
				>
					<!-- Preview (user-content rendering of the preset) -->
					<div class="flex size-full items-center justify-center px-2">
						<div class="flex items-center gap-1">
							<span :style="getHighlightStyle(preset)" class="select-none whitespace-nowrap leading-tight">
								{{ preset.maxWordsPerLine === 1 ? "Word" : "Hello" }}
							</span>
							<span v-if="preset.maxWordsPerLine > 1" :style="getPreviewStyle(preset)" class="select-none whitespace-nowrap leading-tight">
								World
							</span>
						</div>
					</div>
				</AssetTile>
			</AssetGrid>
		</div>

		<!-- Pinned bottom bar: Generate / Add / Remove -->
		<div class="shrink-0 space-y-2 border-t border-line-subtle p-3">
			<!-- Error -->
			<p
				v-if="error"
				class="rounded-md border border-[var(--danger-line)] bg-danger-soft px-2.5 py-2 text-xs leading-relaxed text-danger"
			>
				{{ error }}
			</p>

			<label class="block text-xs text-fg-muted">
			Output language
			<select v-model="outputLanguage" :disabled="isProcessing" class="mt-1 w-full rounded-md border border-line-subtle bg-surface px-2 py-1.5 text-fg">
				<option value="original">Same as audio</option>
				<option value="en">English</option>
				<option value="es">Spanish</option>
			</select>
		</label>

		<!-- Keep progress visible when switching caption tabs. -->
			<template v-if="isProcessing || !hasCaptionTrack || outputLanguage !== 'original'">
				<Button
					variant="primary"
					size="sm"
					block
					:loading="isProcessing"
					@click="handleGenerateSubtitles"
				>
					<Captions v-if="!isProcessing" />
					<span class="min-w-0 truncate">{{ isProcessing ? (processingStep || "Generating…") : outputLanguage !== "original" ? (hasCaptionTrack ? "Replace with translated subtitles" : "Translate subtitles") : hasTranscriptWords ? "Add subtitles" : "Generate subtitles" }}</span>
				</Button>
				<p v-if="!isProcessing" class="text-2xs leading-relaxed text-fg-subtle">
					{{ outputLanguage === "original" ? "Uses the spoken language." : "Translates the transcript and keeps each subtitle aligned with the original audio." }}
				</p>
			</template>

			<!-- Remove captions -->
			<Button
				v-if="hasCaptionTrack"
				:disabled="isProcessing"
				variant="destructive-soft"
				size="sm"
				block
				@click="handleRemoveCaptions"
			>
				<Trash2 />
				Remove all captions
			</Button>
		</div>
	</div>
</template>
