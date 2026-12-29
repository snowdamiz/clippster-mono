import { inject, onScopeDispose, provide, shallowRef, type InjectionKey, type Ref } from "vue";
import type { PreviewClip } from "./preview";
import { recordPreviewClip, type PreviewSource } from "./record-preview";
import { SAMPLE_CLIP } from "./sample";

/** Null while the real clip is loading. */
type PreviewClipRef = Readonly<Ref<PreviewClip | null>>;
const PREVIEW_CLIP: InjectionKey<PreviewClipRef> = Symbol("template preview clip");

/** The clip thumbnails should draw, from the nearest providePreviewClip. */
export const usePreviewClip = (): PreviewClipRef => inject(PREVIEW_CLIP, shallowRef(SAMPLE_CLIP));

/** Gives every template thumbnail below this component the user's own clip. */
export function providePreviewClip() {
	const clip = shallowRef<PreviewClip | null>(null);
	const usingSample = shallowRef(false);
	let controller: AbortController | null = null;
	provide(PREVIEW_CLIP, clip);

	function clear() {
		controller?.abort();
		controller = null;
		clip.value = null;
		usingSample.value = false;
	}

	/** `resolve` finds the footage. Falls back to a drawn sample when that or reading it fails. */
	async function load(resolve: (signal: AbortSignal) => Promise<PreviewSource | null>) {
		clear();
		const current = (controller = new AbortController());
		try {
			const source = await resolve(current.signal);
			if (!source) throw new Error("This clip has no local video");
			await recordPreviewClip(source, current.signal, (next) => {
				if (!current.signal.aborted) clip.value = next;
			});
		} catch (error) {
			if (current.signal.aborted) return;
			console.warn("[TemplatePreview] Could not read the clip:", error);
			// Keep a real frame if there is one; it still beats the sample.
			if (clip.value) return;
			clip.value = SAMPLE_CLIP;
			usingSample.value = true;
		}
	}

	onScopeDispose(clear);
	return { load, clear, usingSample };
}
