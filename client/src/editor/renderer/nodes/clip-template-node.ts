import type { CanvasRenderer } from "../canvas-renderer";
import { BaseNode } from "./base-node";
import { drawTemplate, getTemplateSourceTime, loadTemplateFonts, type StageSize } from "../../templates/render";
import type { ClipTemplate, ClipTemplateState } from "../../templates/types";
import { getPreviewDecodeSinkSize } from "../../lib/preview-decode-settings";

export type ClipTemplateNodeParams = {
	template: ClipTemplate;
	state: ClipTemplateState;
	duration: number;
	stage: StageSize;
	/** Main-track nodes, drawn on the stage rather than on the project canvas. */
	contentNodes: BaseNode[];
};

/**
 * Draws the main video on an off-screen stage shaped like the source, then lets the
 * template place parts of it on the canvas. The content nodes stay children so export
 * prewarm and playback preparation still find their decoders.
 */
export class ClipTemplateNode extends BaseNode<ClipTemplateNodeParams> {
	private stageCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;

	constructor(params: ClipTemplateNodeParams) {
		super(params);
		this.children = params.contentNodes;
	}

	private sourceTime(time: number): number {
		const { template, state, duration } = this.params;
		return getTemplateSourceTime(template, state, time, duration);
	}

	async prefetch({ renderer, time }: { renderer: CanvasRenderer; time: number }): Promise<void> {
		await Promise.all([
			loadTemplateFonts(this.params.template),
			super.prefetch({ renderer, time: this.sourceTime(time) }),
		]);
	}

	/** No sharper than the decoded frames: extra stage pixels would only cost time. */
	private getStageBacking(): StageSize {
		const { stage } = this.params;
		const decode = getPreviewDecodeSinkSize();
		const scale = Math.min(1, decode.width / stage.width, decode.height / stage.height);
		return {
			width: Math.max(1, Math.round(stage.width * scale)),
			height: Math.max(1, Math.round(stage.height * scale)),
		};
	}

	private async renderStage(renderer: CanvasRenderer, time: number, skipPrefetch: boolean) {
		const { stage } = this.params;
		const backing = this.getStageBacking();
		if (
			!this.stageCanvas ||
			this.stageCanvas.width !== backing.width ||
			this.stageCanvas.height !== backing.height
		) {
			this.stageCanvas = new OffscreenCanvas(backing.width, backing.height);
		}
		const context = this.stageCanvas.getContext("2d") as OffscreenCanvasRenderingContext2D | null;
		if (!context) throw new Error("Could not create the template stage");
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.globalAlpha = 1;
		context.globalCompositeOperation = "source-over";
		context.filter = "none";
		context.fillStyle = "black";
		context.fillRect(0, 0, backing.width, backing.height);
		context.setTransform(backing.width / stage.width, 0, 0, backing.height / stage.height, 0, 0);

		// Inherits the frame policy, fps and quality of the real renderer.
		const stageRenderer = Object.create(renderer) as CanvasRenderer;
		stageRenderer.canvas = this.stageCanvas;
		stageRenderer.context = context;
		stageRenderer.width = stage.width;
		stageRenderer.height = stage.height;
		stageRenderer.backingWidth = backing.width;
		stageRenderer.backingHeight = backing.height;
		// The frame counts as drawn on the real renderer, which holds back empty export frames.
		stageRenderer.markVisualDrawn = () => renderer.markVisualDrawn();

		await super.render({ renderer: stageRenderer, time: this.sourceTime(time), skipPrefetch });
		return { canvas: this.stageCanvas, backing };
	}

	async render({
		renderer,
		time,
		skipPrefetch = false,
	}: {
		renderer: CanvasRenderer;
		time: number;
		skipPrefetch?: boolean;
	}): Promise<void> {
		const { template, state, duration } = this.params;
		const { canvas, backing } = await this.renderStage(renderer, time, skipPrefetch);
		drawTemplate({
			ctx: renderer.context,
			template,
			state,
			canvas: { width: renderer.width, height: renderer.height },
			time,
			duration,
			source: canvas,
			stage: backing,
		});
	}
}
