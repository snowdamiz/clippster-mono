/**
 * Composable for interactive element manipulation on the preview canvas.
 * Computes bounding boxes for visible elements, handles hit-testing,
 * drag-to-move, resize handles, and rotation.
 *
 * Coordinate system:
 * - Canvas coords: position (0,0) = canvas center, scale=1 = 100%
 * - Screen coords: pixel position on the displayed (scaled) canvas element
 */
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, type Ref } from "vue";
import { useEditor } from "../useEditor";
import { useElementSelection } from "../timeline/element/useElementSelection";
import { usePreviewFocus } from "./usePreviewFocus";
import { useGuideLines } from "./useGuideLines";
import { useDragRaf } from "../timeline/useDragRaf";
import type {
	TimelineTrack,
	TimelineElement,
	TextElement,
	CaptionElement,
	Transform,
} from "../../types/timeline";
import { isMainTrack } from "../../lib/timeline";
import { buildActiveElementIndex } from "../../lib/timeline-active-elements";

// Singleton offscreen canvas for text measurement
let measureCanvas: HTMLCanvasElement | null = null;
let measureCtx: CanvasRenderingContext2D | null = null;
const TEXT_CANVAS_EDGE_PADDING = 32;
const TEXT_AUTO_FIT_MIN_SCALE = 0.65;
const TEXT_AUTO_FIT_MAX_LINES = 3;

function getMeasureCtx(): CanvasRenderingContext2D {
	if (!measureCanvas) {
		measureCanvas = document.createElement("canvas");
		measureCtx = measureCanvas.getContext("2d")!;
	}
	return measureCtx!;
}

function measureTextLine(ctx: CanvasRenderingContext2D, text: string, letterSpacing: number): number {
	if (letterSpacing === 0) return ctx.measureText(text).width;
	let width = 0;
	for (let i = 0; i < text.length; i++) {
		width += ctx.measureText(text[i]).width;
		if (i < text.length - 1) width += letterSpacing;
	}
	return width;
}

function getMaxLocalTextLineWidth({
	canvasWidth,
	anchorX,
	scale,
	textAlign,
	fontSize,
}: {
	canvasWidth: number;
	anchorX: number;
	scale: number;
	textAlign: TextElement["textAlign"];
	fontSize: number;
}): number {
	const safeScale = Math.max(0.01, scale || 1);
	const minWidth = fontSize * 2;
	let available: number;

	if (textAlign === "left") {
		available = canvasWidth - anchorX - TEXT_CANVAS_EDGE_PADDING;
	} else if (textAlign === "right") {
		available = anchorX - TEXT_CANVAS_EDGE_PADDING;
	} else {
		const left = anchorX - TEXT_CANVAS_EDGE_PADDING;
		const right = canvasWidth - anchorX - TEXT_CANVAS_EDGE_PADDING;
		available = Math.min(left, right) * 2;
	}

	return Math.max(minWidth, available / safeScale);
}

function wrapMeasuredText({
	ctx,
	text,
	maxLineWidth,
	letterSpacing,
}: {
	ctx: CanvasRenderingContext2D;
	text: string;
	maxLineWidth: number;
	letterSpacing: number;
}): string[] {
	const wrapped: string[] = [];
	for (const hardLine of text.split("\n")) {
		if (!hardLine) {
			wrapped.push("");
			continue;
		}

		const parts = hardLine.split(/(\s+)/).filter((part) => part.length > 0);
		let current = "";
		for (const part of parts) {
			const candidate = current ? current + part : part.trimStart();
			if (candidate && measureTextLine(ctx, candidate, letterSpacing) <= maxLineWidth) {
				current = candidate;
				continue;
			}

			if (current.trim().length > 0) {
				wrapped.push(current.trimEnd());
				current = part.trimStart();
			}

			while (current && measureTextLine(ctx, current, letterSpacing) > maxLineWidth) {
				let splitAt = 1;
				for (let i = 1; i <= current.length; i++) {
					if (measureTextLine(ctx, current.slice(0, i), letterSpacing) > maxLineWidth) break;
					splitAt = i;
				}
				wrapped.push(current.slice(0, splitAt));
				current = current.slice(splitAt);
			}
		}
		wrapped.push(current.trimEnd());
	}
	return wrapped.length ? wrapped : [""];
}

function getAutoFitTextLayout({
	ctx,
	text,
	maxLineWidth,
	letterSpacing,
	baseFontSize,
	fontStyle,
	fontWeight,
	fontFamily,
}: {
	ctx: CanvasRenderingContext2D;
	text: string;
	maxLineWidth: number;
	letterSpacing: number;
	baseFontSize: number;
	fontStyle: string;
	fontWeight: string;
	fontFamily: string;
}): { lines: string[]; fontSize: number; maxLineWidth: number } {
	const minFontSize = Math.max(8, baseFontSize * TEXT_AUTO_FIT_MIN_SCALE);
	let fallback: { lines: string[]; fontSize: number; maxLineWidth: number } | null = null;

	for (let fontSize = baseFontSize; fontSize >= minFontSize; fontSize -= 1) {
		ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px "${fontFamily}", sans-serif`;
		const lines = wrapMeasuredText({ ctx, text, maxLineWidth, letterSpacing });
		let widest = 0;
		for (const line of lines) widest = Math.max(widest, measureTextLine(ctx, line, letterSpacing));
		const layout = { lines, fontSize, maxLineWidth: widest };
		fallback = layout;
		if (lines.length <= TEXT_AUTO_FIT_MAX_LINES) return layout;
	}

	return fallback ?? { lines: [text], fontSize: baseFontSize, maxLineWidth: 0 };
}

export type HandlePosition =
	| "top-left"
	| "top-right"
	| "bottom-left"
	| "bottom-right"
	| "rotate";

export interface ElementBounds {
	trackId: string;
	elementId: string;
	elementType: TimelineElement["type"];
	/** Center X in canvas coords */
	cx: number;
	/** Center Y in canvas coords */
	cy: number;
	/** Width in canvas coords (before rotation) */
	width: number;
	/** Height in canvas coords (before rotation) */
	height: number;
	/** Rotation in degrees */
	rotation: number;
	/** Scale factor */
	scale: number;
	/** Original transform reference */
	transform: Transform;
	/** Extra clickable padding in canvas coords; does not affect the visible outline. */
	hitPadding?: number;
}

interface DragState {
	type: "move" | "resize" | "rotate";
	trackId: string;
	elementId: string;
	/** Starting mouse position in canvas coords */
	startCanvasX: number;
	startCanvasY: number;
	/** Original transform at drag start */
	originalTransform: Transform;
	/** For resize: which handle */
	handle?: HandlePosition;
	/** Original element bounds at drag start */
	originalBounds: ElementBounds;
	/** Original transforms for all selected elements on the same track */
	selectedOriginalTransforms?: Record<string, Transform>;
	/** Last transform values computed from pointer movement during this drag. */
	latestTransforms?: Record<string, Transform>;
}

export function usePreviewInteraction({
	canvasRef,
	canvasWidth,
	canvasHeight,
}: {
	canvasRef: Ref<HTMLCanvasElement | null>;
	canvasWidth: Ref<number>;
	canvasHeight: Ref<number>;
}) {
	const { editor, version } = useEditor({
		subscribe: {
			playback: false,
			selection: true,
			timeline: true,
			media: true,
			// Live preview transforms update tracks through ScenesManager, so the
			// selection chrome must listen to scenes to stay aligned while dragging.
			scenes: true,
			// A template takes the main track off the canvas and into its boxes.
			project: true,
		},
	});
	const pointerRaf = useDragRaf();
	type ClientPoint = Pick<MouseEvent, "clientX" | "clientY">;
	let pendingPointerEvent: ClientPoint | null = null;
	let playbackRafId: number | null = null;
	const { selectedElements, selectElement, clearElementSelection } = useElementSelection();
	const { previewFocused, setPreviewFocused } = usePreviewFocus();

	const dragState = ref<DragState | null>(null);
	const hoveredElementId = ref<string | null>(null);
	const playbackTime = shallowRef(editor.playback.getCurrentTime());
	let unsubscribePlayback: (() => void) | null = null;

	// Center alignment guides — visible when element position snaps to center
	const showCenterGuideX = ref(false); // vertical line (element centered horizontally)
	const showCenterGuideY = ref(false); // horizontal line (element centered vertically)
	const CENTER_SNAP_THRESHOLD = 6; // pixels in canvas coords
	const { snapToGuide } = useGuideLines();

	const tracks = computed(() => {
		void version.value;
		return editor.timeline.getTracks();
	});

	/** Per-track elements sorted by startTime for consistent hit-testing. */
	const sortedElementsByTrackId = computed(() => buildActiveElementIndex(tracks.value));

	const currentTime = computed(() => {
		return playbackTime.value;
	});

	onMounted(() => {
		// Coalesce playback ticks to one `playbackTime` write per animation frame so
		// `visibleElements` (text measurement, etc.) is not recomputed at audio-rate.
		unsubscribePlayback = editor.playback.subscribe(() => {
			if (playbackRafId !== null) return;
			playbackRafId = requestAnimationFrame(() => {
				playbackRafId = null;
				const nextTime = editor.playback.getCurrentTime();
				if (nextTime !== playbackTime.value) {
					playbackTime.value = nextTime;
				}
			});
		});
	});

	const dragEndListenerOptions: AddEventListenerOptions = { capture: true };

	onUnmounted(() => {
		unsubscribePlayback?.();
		unsubscribePlayback = null;
		if (playbackRafId !== null) {
			cancelAnimationFrame(playbackRafId);
			playbackRafId = null;
		}
		pointerRaf.flush();
		window.removeEventListener("mousemove", handleMouseMove);
		window.removeEventListener("mouseup", handleMouseUp, dragEndListenerOptions);
		window.removeEventListener("pointerup", handlePointerDragEnd, dragEndListenerOptions);
		window.removeEventListener("pointercancel", handlePointerDragEnd, dragEndListenerOptions);
		window.removeEventListener("blur", handleMouseUp);
		dragState.value = null;
		showCenterGuideX.value = false;
		showCenterGuideY.value = false;
	});

	const selectedElementIdSet = computed(() => new Set(selectedElements.value.map((s) => s.elementId)));

	/**
	 * Get all visual elements visible at the current time, with their bounding boxes.
	 * Returns in top-to-bottom render order (last = topmost visually).
	 */
	const visibleElements = computed((): ElementBounds[] => {
		void version.value;
		const time = currentTime.value;
		const cw = canvasWidth.value;
		const ch = canvasHeight.value;
		const result: ElementBounds[] = [];

		// Mirror scene-builder's orderedTracksBottomToTop so hit-testing matches
		// what the user sees on the preview.
		const isOverlayTrack = (track: TimelineTrack) =>
			track.type === "text" || track.type === "caption" || track.type === "sticker";
		const hasTemplate = !!editor.project.getActiveOrNull()?.settings.clipTemplate;
		const visibleTracks = tracks.value.filter(
			(t) => !("hidden" in t && t.hidden) && !(hasTemplate && isMainTrack(t)),
		);
		const orderedTracks = [
			...visibleTracks.filter((t) => isMainTrack(t)),
			...visibleTracks.filter((t) => !isMainTrack(t) && !isOverlayTrack(t)),
			...visibleTracks.filter((t) => isOverlayTrack(t)),
		];

		for (const track of orderedTracks) {
			const elements = [...(sortedElementsByTrackId.value.get(track.id) ?? track.elements)]
				.sort((a, b) => {
					const aOrder = a.orderIndex ?? 0;
					const bOrder = b.orderIndex ?? 0;
					if (aOrder !== bOrder) return aOrder - bOrder;
					if (a.startTime !== b.startTime) return a.startTime - b.startTime;
					return a.id.localeCompare(b.id);
				});
			for (const element of elements) {
				if ("hidden" in element && element.hidden) continue;
				const start = element.startTime;
				const end = start + element.duration;
				if (time < start || time >= end) continue;

				if (!("transform" in element)) continue;

				const transform = (element as any).transform as Transform;
				if (!transform) continue;

				const bounds = computeElementBounds({
					element,
					track,
					transform,
					canvasWidth: cw,
					canvasHeight: ch,
				});

				if (bounds) result.push(bounds);
			}
		}

		return result;
	});

	/**
	 * All selected elements that are visible at the current time (in selection order).
	 * Used for multi-select outlines on the canvas.
	 */
	const selectedVisibleBoundsList = computed((): ElementBounds[] => {
		const vis = visibleElements.value;
		const out: ElementBounds[] = [];
		for (const sel of selectedElements.value) {
			const b = vis.find((x) => x.trackId === sel.trackId && x.elementId === sel.elementId);
			if (b) out.push(b);
		}
		return out;
	});

	/**
	 * Primary selected element bounds (first visible in selection order).
	 * Resize/rotate handles and mask editing use this element.
	 */
	const selectedBounds = computed((): ElementBounds | null => {
		return selectedVisibleBoundsList.value[0] ?? null;
	});

	function computeElementBounds({
		element,
		track,
		transform,
		canvasWidth: cw,
		canvasHeight: ch,
	}: {
		element: TimelineElement;
		track: TimelineTrack;
		transform: Transform;
		canvasWidth: number;
		canvasHeight: number;
	}): ElementBounds | null {
		const cx = cw / 2 + transform.position.x;
		const cy = ch / 2 + transform.position.y;

		let width: number;
		let height: number;

		if (element.type === "video" || element.type === "image") {
			// Get source dimensions from media asset — needed for both cropped and uncropped paths
			const mediaAsset = editor.media.getAssets().find((a) => a.id === (element as any).mediaId);
			const srcW = mediaAsset?.width ?? cw;
			const srcH = mediaAsset?.height ?? ch;

			const crop = (element as any).crop;
			const hasCrop = crop && (crop.top > 0 || crop.right > 0 || crop.bottom > 0 || crop.left > 0);
			if (hasCrop) {
				// Cropped: contain-fit the cropped region into the canvas
				const croppedW = srcW * (1 - crop.left - crop.right);
				const croppedH = srcH * (1 - crop.top - crop.bottom);
				const containScale = Math.min(cw / croppedW, ch / croppedH);
				width = croppedW * containScale * transform.scale;
				height = croppedH * containScale * transform.scale;
			} else {
				// No crop: contain-fit the full media into the canvas (matches VideoNode.render exactly)
				const containScale = Math.min(cw / srcW, ch / srcH);
				width = srcW * containScale * transform.scale;
				height = srcH * containScale * transform.scale;
			}
		} else if (element.type === "text") {
			const textEl = element as TextElement;
			const fontSize = textEl.fontSize ?? 48;
			const content = textEl.content ?? "";
			const fontWeight = textEl.fontWeight === "bold" ? "bold" : textEl.fontWeight || "normal";
			const fontStyle = textEl.fontStyle === "italic" ? "italic" : "normal";
			const fontFamily = textEl.fontFamily ?? "sans-serif";
			const letterSpacing = textEl.letterSpacing ?? 0;
			const lineHeight = textEl.lineHeight ?? 1.2;
			const textAlign = textEl.textAlign ?? "center";

			const ctx = getMeasureCtx();
			const maxLineWidth = getMaxLocalTextLineWidth({
				canvasWidth: cw,
				anchorX: cx,
				scale: transform.scale,
				textAlign,
				fontSize,
			});
			const textLayout = getAutoFitTextLayout({
				ctx,
				text: content || " ",
				maxLineWidth,
				letterSpacing,
				baseFontSize: fontSize,
				fontStyle,
				fontWeight,
				fontFamily,
			});
			const textW = textLayout.maxLineWidth;
			const textH = textLayout.fontSize * lineHeight * textLayout.lines.length;

			// Padding: bubble padding or default
			const bubbleStyle = textEl.bubbleStyle ?? "none";
			const bubblePad = bubbleStyle !== "none" ? (textEl.bubblePadding ?? 16) : 0;
			const padX = bubblePad > 0 ? bubblePad : 8;
			const padY = bubblePad > 0 ? bubblePad : 4;

			width = Math.max(textW + padX * 2, 40) * transform.scale;
			height = Math.max(textH + padY * 2, 20) * transform.scale;
		} else if (element.type === "caption") {
			const captionEl = element as CaptionElement;
			const fontSize = captionEl.fontSize ?? 48;
			const maxPerLine = captionEl.maxWordsPerLine ?? 4;
			const lineHeight = captionEl.lineHeight ?? 1.3;
			const letterSpacing = captionEl.letterSpacing ?? 0;
			const fontWeight = captionEl.fontWeight === "bold" || Number(captionEl.fontWeight) >= 700 ? "bold" : captionEl.fontWeight || "normal";
			const fontStyle = captionEl.fontStyle === "italic" ? "italic" : "normal";
			const fontFamily = captionEl.fontFamily ?? "Montserrat";

			const ctx = getMeasureCtx();
			ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px "${fontFamily}", sans-serif`;

			// Estimate bounding box from the longest line of words
			// Caption lines contain words; we measure the widest visual line
			let maxLineW = 0;
			let totalVisualLines = 0;
			for (const line of captionEl.lines) {
				const words = line.words ?? [];
				// Words are split into visual lines of maxPerLine each
				for (let i = 0; i < words.length; i += maxPerLine) {
					const chunk = words.slice(i, i + maxPerLine);
					let lineW = 0;
					for (let j = 0; j < chunk.length; j++) {
						const text = chunk[j].word;
						lineW += ctx.measureText(text).width + letterSpacing * text.length;
						if (j < chunk.length - 1) lineW += ctx.measureText(" ").width + letterSpacing;
					}
					if (lineW > maxLineW) maxLineW = lineW;
					totalVisualLines++;
				}
			}

			// Fallback: if no lines/words, use a reasonable default
			if (totalVisualLines === 0) {
				totalVisualLines = 1;
				maxLineW = fontSize * 4;
			}

			const textW = maxLineW;
			const textH = fontSize * lineHeight * totalVisualLines;
			const padX = 16;
			const padY = 12;

			width = Math.max(textW + padX * 2, 60) * transform.scale;
			height = Math.max(textH + padY * 2, 30) * transform.scale;
		} else if (element.type === "sticker") {
			const baseSize = 200;
			width = baseSize * transform.scale;
			height = baseSize * transform.scale;
		} else {
			return null;
		}

		return {
			trackId: track.id,
			elementId: element.id,
			elementType: element.type,
			cx,
			cy,
			width,
			height,
			rotation: transform.rotate,
			scale: transform.scale,
			transform,
			hitPadding: element.type === "text" || element.type === "caption" ? 48 : 0,
		};
	}

	/**
	 * Convert screen (pixel) coordinates on the displayed canvas to canvas coordinates.
	 */
	function screenToCanvas(screenX: number, screenY: number): { x: number; y: number } | null {
		const canvas = canvasRef.value;
		if (!canvas) return null;
		const rect = canvas.getBoundingClientRect();
		const scaleX = canvasWidth.value / rect.width;
		const scaleY = canvasHeight.value / rect.height;
		return {
			x: (screenX - rect.left) * scaleX,
			y: (screenY - rect.top) * scaleY,
		};
	}

	/**
	 * Convert canvas coordinates to screen (pixel) coordinates.
	 */
	function canvasToScreen(canvasX: number, canvasY: number): { x: number; y: number } | null {
		const canvas = canvasRef.value;
		if (!canvas) return null;
		const rect = canvas.getBoundingClientRect();
		const scaleX = rect.width / canvasWidth.value;
		const scaleY = rect.height / canvasHeight.value;
		return {
			x: canvasX * scaleX + rect.left,
			y: canvasY * scaleY + rect.top,
		};
	}

	/**
	 * Hit-test: find the topmost element at a canvas coordinate.
	 * Tests in reverse order (topmost first).
	 */
	function hitTest(canvasX: number, canvasY: number): ElementBounds | null {
		const elements = visibleElements.value;
		for (let i = elements.length - 1; i >= 0; i--) {
			const bounds = elements[i];
			if (isPointInBounds(canvasX, canvasY, bounds)) {
				return bounds;
			}
		}
		return null;
	}

	/**
	 * Check if a point (in canvas coords) is inside an element's rotated bounding box.
	 */
	function isPointInBounds(px: number, py: number, bounds: ElementBounds): boolean {
		const rad = (-bounds.rotation * Math.PI) / 180;
		const cos = Math.cos(rad);
		const sin = Math.sin(rad);
		const dx = px - bounds.cx;
		const dy = py - bounds.cy;
		const localX = dx * cos - dy * sin;
		const localY = dx * sin + dy * cos;
		const hitPadding = bounds.hitPadding ?? 0;
		const halfW = bounds.width / 2 + hitPadding;
		const halfH = bounds.height / 2 + hitPadding;
		return Math.abs(localX) <= halfW && Math.abs(localY) <= halfH;
	}

	// --- Interaction handlers ---

	function isTrackLocked(trackId: string): boolean {
		return editor.timeline.getTracks().find((t) => t.id === trackId)?.locked === true;
	}

	function cloneTransform(transform: Transform): Transform {
		return {
			scale: transform.scale,
			rotate: transform.rotate,
			position: { x: transform.position.x, y: transform.position.y },
		};
	}

	/** Resolve which element transforms a canvas drag/resize should affect. */
	function getTransformTargetIds(trackId: string, primaryElementId: string): string[] {
		const track = editor.timeline.getTrackById({ trackId });
		const selectedIds = editor.selection
			.getSelectedElements()
			.filter((s) => s.trackId === trackId)
			.map((s) => s.elementId);
		const ids = new Set(selectedIds);
		ids.add(primaryElementId);

		if (track?.type === "caption" && track.elements.length > 1) {
			const allTrackIds = track.elements.map((e) => e.id);
			if (allTrackIds.every((id) => ids.has(id))) {
				return allTrackIds;
			}
		}

		return [...ids];
	}

	async function handleCanvasMouseDown(event: MouseEvent) {
		if (event.button !== 0) return;

		const pos = screenToCanvas(event.clientX, event.clientY);
		if (!pos) return;

		const hit = hitTest(pos.x, pos.y);
		if (hit) {
			let releasedBeforeDrag = false;
			// If the clicked element is already part of a multi-selection (e.g. caption track),
			// preserve the selection so the entire group moves together.
			const selectedOnTrack = editor.selection
				.getSelectedElements()
				.filter((s) => s.trackId === hit.trackId);
			const hitInSelection = selectedOnTrack.some((s) => s.elementId === hit.elementId);
			if (!hitInSelection) {
				const markOpts: AddEventListenerOptions = { capture: true };
				const markReleased = (upEvent: MouseEvent | PointerEvent) => {
					if (upEvent.button === event.button) {
						releasedBeforeDrag = true;
					}
				};
				window.addEventListener("mouseup", markReleased, markOpts);
				window.addEventListener("pointerup", markReleased, markOpts);
				selectElement({ trackId: hit.trackId, elementId: hit.elementId });
				// Wait for Vue to flush DOM updates before recording the drag start position.
				// Selecting a new element may cause the PropertiesPanel to appear on the right,
				// which shifts the canvas position in the flex layout. If we call startDrag
				// before the layout settles, getBoundingClientRect() returns the pre-shift rect
				// and any subsequent mousemove produces a phantom delta, making the element jump.
				await nextTick();
				window.removeEventListener("mouseup", markReleased, markOpts);
				window.removeEventListener("pointerup", markReleased, markOpts);
			}
			setPreviewFocused(true);
			if (releasedBeforeDrag) return;
			// Prevent drag on locked tracks (still allow selection)
			if (isTrackLocked(hit.trackId)) return;
			startDrag(event, hit, "move");
		} else {
			clearElementSelection();
			// If pointer-up was missed (WebView / pen / capture quirks), a prior drag can
			// stay active forever; empty-canvas click must reset it.
			if (dragState.value) handleMouseUp();
		}
	}

	function handleHandleMouseDown(event: MouseEvent, handle: HandlePosition, bounds: ElementBounds) {
		event.preventDefault();
		event.stopPropagation();
		// Prevent resize/rotate on locked tracks
		if (isTrackLocked(bounds.trackId)) return;
		if (handle === "rotate") {
			startDrag(event, bounds, "rotate");
		} else {
			startDrag(event, bounds, "resize", handle);
		}
	}

	function startDrag(event: MouseEvent, bounds: ElementBounds, type: DragState["type"], handle?: HandlePosition) {
		const pos = screenToCanvas(event.clientX, event.clientY);
		if (!pos) return;

		const selectedOnTrack = getTransformTargetIds(bounds.trackId, bounds.elementId);
		const track = editor.timeline.getTrackById({ trackId: bounds.trackId });
		const selectedOriginalTransforms: Record<string, Transform> = {};
		for (const elementId of selectedOnTrack) {
			const element = track?.elements.find((e) => e.id === elementId);
			if (element && "transform" in element) {
				const t = (element as { transform: Transform }).transform;
				selectedOriginalTransforms[elementId] = cloneTransform(t);
			}
		}

		dragState.value = {
			type,
			trackId: bounds.trackId,
			elementId: bounds.elementId,
			startCanvasX: pos.x,
			startCanvasY: pos.y,
			originalTransform: { ...bounds.transform, position: { ...bounds.transform.position } },
			handle,
			originalBounds: { ...bounds },
			selectedOriginalTransforms,
		};

		window.addEventListener("mousemove", handleMouseMove);
		window.addEventListener("mouseup", handleMouseUp, dragEndListenerOptions);
		window.addEventListener("pointerup", handlePointerDragEnd, dragEndListenerOptions);
		window.addEventListener("pointercancel", handlePointerDragEnd, dragEndListenerOptions);
		window.addEventListener("blur", handleMouseUp);
	}

	function handlePointerDragEnd(event: PointerEvent) {
		if (event.type === "pointerup" && event.pointerType === "mouse" && event.button !== 0) return;
		handleMouseUp(event);
	}

	function runPointerDragFromEvent(event: ClientPoint) {
		const ds = dragState.value;
		if (!ds) return;

		const pos = screenToCanvas(event.clientX, event.clientY);
		if (!pos) return;

		const deltaX = pos.x - ds.startCanvasX;
		const deltaY = pos.y - ds.startCanvasY;

		if (ds.type === "move") {
			let newX = ds.originalTransform.position.x + deltaX;
			let newY = ds.originalTransform.position.y + deltaY;

			// Snap to center when close
			const snappedX = Math.abs(newX) < CENTER_SNAP_THRESHOLD;
			const snappedY = Math.abs(newY) < CENTER_SNAP_THRESHOLD;
			if (snappedX) newX = 0;
			if (snappedY) newY = 0;
			showCenterGuideX.value = snappedX;
			showCenterGuideY.value = snappedY;

			// Snap to custom/thirds/safe guide lines when not already snapped to center
			if (!snappedX) {
				const cw = canvasWidth.value;
				const normalizedX = (newX + cw / 2) / cw;
				const guideSnapX = snapToGuide("x", normalizedX);
				if (guideSnapX !== null) newX = guideSnapX * cw - cw / 2;
			}
			if (!snappedY) {
				const ch = canvasHeight.value;
				const normalizedY = (newY + ch / 2) / ch;
				const guideSnapY = snapToGuide("y", normalizedY);
				if (guideSnapY !== null) newY = guideSnapY * ch - ch / 2;
			}

			applyMoveDelta(ds.trackId, ds, deltaX, deltaY, newX, newY);
		} else if (ds.type === "resize") {
			handleResize(ds, pos.x, pos.y);
		} else if (ds.type === "rotate") {
			handleRotate(ds, pos.x, pos.y);
		}
	}

	function flushPointerDrag() {
		const event = pendingPointerEvent;
		pendingPointerEvent = null;
		if (!event || !dragState.value) return;
		runPointerDragFromEvent(event);
	}

	function isPrimaryButtonDown(event: MouseEvent): boolean {
		return (event.buttons & 1) === 1;
	}

	function handleMouseMove(event: MouseEvent) {
		if (!dragState.value) return;
		if (!isPrimaryButtonDown(event)) {
			handleMouseUp(undefined, false);
			return;
		}
		pendingPointerEvent = event;
		pointerRaf.schedule(flushPointerDrag);
	}

	function handleResize(ds: DragState, canvasX: number, canvasY: number) {
		const ob = ds.originalBounds;
		const rad = (-ob.rotation * Math.PI) / 180;
		const cos = Math.cos(rad);
		const sin = Math.sin(rad);

		// Current mouse in local (unrotated) space relative to element center
		const dx = canvasX - ob.cx;
		const dy = canvasY - ob.cy;
		const localX = dx * cos - dy * sin;
		const localY = dx * sin + dy * cos;

		// Start mouse in local space
		const sdx = ds.startCanvasX - ob.cx;
		const sdy = ds.startCanvasY - ob.cy;
		const startLocalX = sdx * cos - sdy * sin;
		const startLocalY = sdx * sin + sdy * cos;

		// Compute scale ratio based on distance from center
		const startDist = Math.sqrt(startLocalX * startLocalX + startLocalY * startLocalY);
		const currentDist = Math.sqrt(localX * localX + localY * localY);

		if (startDist < 1) return;

		const scaleRatio = currentDist / startDist;
		const newScale = Math.max(0.05, ds.originalTransform.scale * scaleRatio);

		applyScaleDelta(ds.trackId, ds, newScale / ds.originalTransform.scale, newScale);
	}

	function handleRotate(ds: DragState, canvasX: number, canvasY: number) {
		const ob = ds.originalBounds;
		const startAngle = Math.atan2(ds.startCanvasY - ob.cy, ds.startCanvasX - ob.cx);
		const currentAngle = Math.atan2(canvasY - ob.cy, canvasX - ob.cx);
		const deltaAngle = ((currentAngle - startAngle) * 180) / Math.PI;

		let newRotation = ds.originalTransform.rotate + deltaAngle;
		// Snap to 0/90/180/270 within 5 degrees
		const snapAngles = [0, 90, 180, 270, -90, -180, -270, 360];
		for (const snap of snapAngles) {
			if (Math.abs(newRotation - snap) < 5) {
				newRotation = snap;
				break;
			}
		}

		applyRotateDelta(ds.trackId, ds, deltaAngle, newRotation);
	}

	function handleMouseUp(event?: Event, applyFinalPointer = true) {
		if (dragState.value && applyFinalPointer) {
			pointerRaf.flush();
			const e =
				event instanceof MouseEvent || event instanceof PointerEvent ? event : pendingPointerEvent;
			pendingPointerEvent = null;
			if (e) runPointerDragFromEvent(e);
		} else {
			pendingPointerEvent = null;
			pointerRaf.flush();
		}

		const ds = dragState.value;
		if (ds) {
			const selectedOriginal = ds.selectedOriginalTransforms ?? {};
			const latestTransforms = ds.latestTransforms ?? {};
			const targetIds = new Set([...Object.keys(selectedOriginal), ...Object.keys(latestTransforms)]);

			// Commit the final transform via command for undo/redo. Use the values
			// computed by the drag itself; reading back from live scene state is fragile
			// because the live preview path mutates scenes outside TimelineManager.
			const track = editor.timeline.getTrackById({ trackId: ds.trackId });
			if (track && targetIds.size > 0) {
				const finalTransforms = new Map<string, Transform>();

				for (const elId of targetIds) {
					const t = latestTransforms[elId];
					if (!t) continue;
					finalTransforms.set(elId, cloneTransform(t));
				}

				let changed = false;
				for (const [elId, finalTransform] of finalTransforms.entries()) {
					const orig = selectedOriginal[elId];
					if (!orig) continue;
					if (
						finalTransform.position.x !== orig.position.x ||
						finalTransform.position.y !== orig.position.y ||
						finalTransform.scale !== orig.scale ||
						finalTransform.rotate !== orig.rotate
					) {
						changed = true;
						break;
					}
				}

				if (changed) {
					const batchUpdates = [...finalTransforms.entries()]
						.filter(([elId]) => selectedOriginal[elId])
						.map(([elementId, transform]) => ({ elementId, transform }));

					if (batchUpdates.length > 0) {
						editor.timeline.updateElementsTransformsBatch({
							trackId: ds.trackId,
							updates: batchUpdates,
							previousTransforms: batchUpdates.map(({ elementId }) => ({
								elementId,
								transform: cloneTransform(selectedOriginal[elementId]),
							})),
						});
					}
				}
			}
		}
		dragState.value = null;
		showCenterGuideX.value = false;
		showCenterGuideY.value = false;
		window.removeEventListener("mousemove", handleMouseMove);
		window.removeEventListener("mouseup", handleMouseUp, dragEndListenerOptions);
		window.removeEventListener("pointerup", handlePointerDragEnd, dragEndListenerOptions);
		window.removeEventListener("pointercancel", handlePointerDragEnd, dragEndListenerOptions);
		window.removeEventListener("blur", handleMouseUp);
	}

	/**
	 * Apply transform directly (no command, for live preview during drag).
	 */
	function applyTransform(trackId: string, elementId: string, transform: Transform) {
		applyTransformDirect(trackId, elementId, transform);
	}

	function applyMoveDelta(
		trackId: string,
		ds: DragState,
		deltaX: number,
		deltaY: number,
		primaryX: number,
		primaryY: number,
	) {
		const selectedOriginal = ds.selectedOriginalTransforms ?? {};
		const latestTransforms: Record<string, Transform> = {};
		const currentTracks = editor.timeline.getTracks();
		const updatedTracks = currentTracks.map((t) => {
			if (t.id !== trackId) return t;
			return {
				...t,
				elements: t.elements.map((el) => {
					const orig = selectedOriginal[el.id];
					if (!orig) return el;
					if (el.id === ds.elementId) {
						const transform = { ...orig, position: { x: primaryX, y: primaryY } };
						latestTransforms[el.id] = transform;
						return {
							...el,
							transform,
						};
					}
					const transform = {
						...orig,
						position: {
							x: orig.position.x + deltaX,
							y: orig.position.y + deltaY,
						},
					};
					latestTransforms[el.id] = transform;
					return {
						...el,
						transform,
					};
				}),
			} as typeof t;
		});
		ds.latestTransforms = latestTransforms;
		editor.timeline.updateTracks(updatedTracks);
	}

	function applyScaleDelta(trackId: string, ds: DragState, ratio: number, primaryScale: number) {
		const selectedOriginal = ds.selectedOriginalTransforms ?? {};
		const latestTransforms: Record<string, Transform> = {};
		const currentTracks = editor.timeline.getTracks();
		const updatedTracks = currentTracks.map((t) => {
			if (t.id !== trackId) return t;
			return {
				...t,
				elements: t.elements.map((el) => {
					const orig = selectedOriginal[el.id];
					if (!orig) return el;
					if (el.id === ds.elementId) {
						const transform = { ...orig, scale: primaryScale };
						latestTransforms[el.id] = transform;
						return { ...el, transform };
					}
					const transform = { ...orig, scale: Math.max(0.05, orig.scale * ratio) };
					latestTransforms[el.id] = transform;
					return { ...el, transform };
				}),
			} as typeof t;
		});
		ds.latestTransforms = latestTransforms;
		editor.timeline.updateTracks(updatedTracks);
	}

	function applyRotateDelta(trackId: string, ds: DragState, deltaAngle: number, primaryRotation: number) {
		const selectedOriginal = ds.selectedOriginalTransforms ?? {};
		const latestTransforms: Record<string, Transform> = {};
		const currentTracks = editor.timeline.getTracks();
		const updatedTracks = currentTracks.map((t) => {
			if (t.id !== trackId) return t;
			return {
				...t,
				elements: t.elements.map((el) => {
					const orig = selectedOriginal[el.id];
					if (!orig) return el;
					if (el.id === ds.elementId) {
						const transform = { ...orig, rotate: primaryRotation };
						latestTransforms[el.id] = transform;
						return { ...el, transform };
					}
					const transform = { ...orig, rotate: orig.rotate + deltaAngle };
					latestTransforms[el.id] = transform;
					return { ...el, transform };
				}),
			} as typeof t;
		});
		ds.latestTransforms = latestTransforms;
		editor.timeline.updateTracks(updatedTracks);
	}

	function applyTransformDirect(trackId: string, elementId: string, transform: Transform) {
		const selectedOnTrack = new Set(getTransformTargetIds(trackId, elementId));
		const nextTransform = cloneTransform(transform);

		const currentTracks = editor.timeline.getTracks();
		const updatedTracks = currentTracks.map((t) => {
			if (t.id !== trackId) return t;
			return {
				...t,
				elements: t.elements.map((el) =>
					selectedOnTrack.has(el.id) ? { ...el, transform: nextTransform } : el,
				),
			} as typeof t;
		});
		editor.timeline.updateTracks(updatedTracks);
	}

	function handleCanvasMouseMove(event: MouseEvent) {
		if (dragState.value) return;
		const pos = screenToCanvas(event.clientX, event.clientY);
		if (!pos) {
			hoveredElementId.value = null;
			return;
		}
		const hit = hitTest(pos.x, pos.y);
		hoveredElementId.value = hit?.elementId ?? null;
	}

	return {
		visibleElements,
		selectedElementIdSet,
		selectedVisibleBoundsList,
		selectedBounds,
		dragState,
		hoveredElementId,
		currentTime,
		showCenterGuideX,
		showCenterGuideY,
		previewFocused,
		screenToCanvas,
		canvasToScreen,
		handleCanvasMouseDown,
		handleHandleMouseDown,
		handleCanvasMouseMove,
	};
}
