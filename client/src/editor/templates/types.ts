import type { CaptionStyle } from "../lib/timeline-captions";

/** Parts of the source video a template box can show. */
export type TemplateSourceId = "facecam" | "gameplay" | "full";
export type TemplateBoxId = "cam" | "game" | "main";
export type TemplateCategory = "gameplay" | "reaction" | "story" | "retro";

/** Rectangle in 0..1 of the source frame, so it survives a change of source resolution. */
export interface TemplateRegion {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** The user's changes to one box. Missing values mean "what the template does by default". */
export interface TemplateBoxState {
	source?: TemplateSourceId;
	zoom?: number;
	/** Pan as a fraction of the source region. */
	panX?: number;
	panY?: number;
}

/** Everything a project saves about its template. */
export interface ClipTemplateState {
	id: string;
	boxes: Partial<Record<TemplateBoxId, TemplateBoxState>>;
	texts: Record<string, string>;
	/** Marker position on the 1080x1920 design canvas. */
	mark?: { x: number; y: number } | null;
	/** Timeline second the template builds up to. Null uses the default point. */
	peak: number | null;
	regions: { facecam: TemplateRegion | null; gameplay: TemplateRegion | null };
}

export interface TemplateFrame {
	/** Timeline seconds. */
	time: number;
	duration: number;
	peak: number;
	/** The un-templated main video frame. */
	source: CanvasImageSource;
	sourceWidth: number;
	sourceHeight: number;
	state: ClipTemplateState;
	/** Records where each box landed. Set only while measuring, never while rendering. */
	onBox?: (box: DrawnTemplateBox) => void;
}

export interface TemplatePoint {
	x: number;
	y: number;
}

export interface DrawnTemplateBox {
	id: TemplateBoxId;
	/** Corners on the design canvas, clockwise from the top left. */
	corners: [TemplatePoint, TemplatePoint, TemplatePoint, TemplatePoint];
	/** Design pixels covered by the whole source region, for turning a drag into a pan. */
	regionWidth: number;
	regionHeight: number;
	/** How far the picture can move before its edge shows, as a fraction of the region. */
	maxPanX: number;
	maxPanY: number;
}

export type TemplateContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface ClipTemplate {
	id: string;
	name: string;
	category: TemplateCategory;
	description: string;
	boxes: { id: TemplateBoxId; label: string }[];
	texts: {
		id: string;
		label: string;
		placeholder: string;
		multiline?: boolean;
		/** Works well empty, so previews do not show its hint. */
		optional?: boolean;
	}[];
	/** True when the template does something at the big moment. */
	usesPeak?: boolean;
	/** Default marker position, for templates that point at something. */
	mark?: TemplatePoint;
	/** How long the marker stays after the big moment. Omit when it stays to the end. */
	markSeconds?: number;
	/** CSS font shorthands the template draws with. */
	fonts: string[];
	/** Caption look, and the design-canvas height of the caption centre. */
	captions: { style: CaptionStyle; y: number };
	/**
	 * Which source second to show. Audio always plays straight through, so a template
	 * may only leave live time inside a window and must return to it.
	 */
	sourceTime?: (frame: Pick<TemplateFrame, "time" | "duration" | "peak">) => number;
	draw: (ctx: TemplateContext, frame: TemplateFrame) => void;
}
