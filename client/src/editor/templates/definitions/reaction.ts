import { captionLook } from "../caption-looks";
import {
	DESIGN_HEIGHT as H,
	DESIGN_WIDTH as W,
	FONTS,
	drawBox,
	easeInOut,
	fill,
	flash,
	label,
	shake,
	templateText,
	vignette,
	wrapText,
} from "../draw-kit";
import type { ClipTemplate } from "../types";

const MEME_STEP = 0.28;
const MEME_ZOOMS = [1.1, 1.6, 2.4];
const MEME_HOLD = 1.8;

export const REACTION_TEMPLATES: ClipTemplate[] = [
	{
		id: "slow-creep",
		name: "Slow Creep",
		category: "reaction",
		description: "One long zoom into the face until the big moment, then it snaps back",
		boxes: [{ id: "cam", label: "Main video" }],
		texts: [],
		usesPeak: true,
		fonts: [FONTS.text(46)],
		captions: {
			y: 1560,
			style: captionLook({
				fontFamily: "Inter",
				fontSize: 48,
				fontWeight: "700",
				highlightStyle: "none",
				outline: 2,
				textCase: "lowercase",
				maxWordsPerLine: 4,
			}),
		},
		draw(ctx, frame) {
			const creeping = frame.time < frame.peak;
			const progress = creeping ? easeInOut(frame.time / Math.max(0.5, frame.peak)) : 0;
			drawBox(ctx, frame, "cam", 0, 0, W, H, {
				zoom: 1 + progress * 1.4,
				filter: creeping
					? `saturate(${(1 - progress).toFixed(3)}) contrast(${(1 + progress * 0.35).toFixed(3)})`
					: undefined,
			});
			vignette(ctx, creeping ? 0.3 + progress * 0.6 : 0.2);
			flash(ctx, frame.time, frame.peak);
		},
	},
	{
		id: "meme-caption",
		name: "Meme Caption",
		category: "reaction",
		description: "A joke on a white bar, then crash zooms at the punchline",
		boxes: [
			{ id: "game", label: "Main video" },
			{ id: "cam", label: "Punchline zoom" },
		],
		texts: [{ id: "joke", label: "Joke", placeholder: "me when…", multiline: true }],
		usesPeak: true,
		fonts: [FONTS.text(72)],
		captions: { y: 1640, style: captionLook({ fontFamily: "Anton", fontWeight: "400", fontSize: 100, outline: 10 }) },
		draw(ctx, frame) {
			const age = frame.time - frame.peak;
			const punchline = age >= 0 && age < MEME_HOLD;
			const step = punchline ? Math.min(MEME_ZOOMS.length - 1, Math.floor(age / MEME_STEP)) : 0;
			const lines = wrapText(ctx, templateText(frame, "joke"), FONTS.text(72), 960, 4);
			// Without a joke there is no bar: an empty white strip would look broken.
			const top = lines.length > 0 ? 190 + lines.length * 88 : 0;
			fill(ctx, "#fff");
			ctx.save();
			ctx.beginPath();
			ctx.rect(0, top, W, H - top);
			ctx.clip();
			if (punchline) shake(ctx, frame.time, frame.peak + step * MEME_STEP, 60);
			drawBox(ctx, frame, punchline ? "cam" : "game", -30, top - 30, W + 60, H - top + 60, {
				zoom: punchline ? MEME_ZOOMS[step] : 1,
				filter: punchline
					? step === MEME_ZOOMS.length - 1
						? "saturate(3) contrast(2) brightness(1.1)"
						: `contrast(${1.1 + step * 0.15})`
					: undefined,
			});
			ctx.restore();
			lines.forEach((line, i) =>
				label(ctx, line, 60, 170 + i * 88, FONTS.text(72), "#0B0B0C", { align: "left" }),
			);
		},
	},
];
