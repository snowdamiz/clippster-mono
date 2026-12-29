import { captionLook } from "../caption-looks";
import {
	DESIGN_HEIGHT as H,
	DESIGN_WIDTH as W,
	FONTS,
	clamp,
	drawBlurredFill,
	drawBox,
	easeBack,
	easeInOut,
	easeOut,
	fill,
	flash,
	label,
	noise,
	panel,
	punch,
	shotAt,
	templateText,
	windowStart,
	wrapText,
} from "../draw-kit";
import type { ClipTemplate } from "../types";

const CYAN = "#00F0C8";

/** Instant replay timing: live, rewind, half speed, then back to live. */
const REPLAY = { lead: 0.4, rewind: 0.6, back: 1.3, slow: 0.5 };
const replayLength = REPLAY.rewind + (REPLAY.back + 0.3) / REPLAY.slow;
const replayStart = (peak: number, duration: number) =>
	windowStart(peak + REPLAY.lead, replayLength, duration);

const WHIP_SHOTS = [1.8, 1.5, 2.2, 1.6];

export const GAMEPLAY_TEMPLATES: ClipTemplate[] = [
	{
		id: "classic-split",
		name: "Classic Split",
		category: "gameplay",
		description: "Facecam on top, gameplay below, captions on the seam",
		boxes: [
			{ id: "cam", label: "Top half" },
			{ id: "game", label: "Bottom half" },
		],
		texts: [],
		usesPeak: true,
		fonts: [FONTS.bold(92)],
		captions: { y: 700, style: captionLook({ fontSize: 88, highlightColor: "#35F27F", outline: 11, maxWordsPerLine: 2 }) },
		draw(ctx, frame) {
			const zoom = 1 + 0.1 * punch(frame.time, frame.peak, 0.6);
			drawBox(ctx, frame, "cam", 0, 0, W, 700, { zoom });
			drawBox(ctx, frame, "game", 0, 700, W, H - 700, { zoom });
			ctx.fillStyle = "#fff";
			ctx.fillRect(0, 695, W, 10);
		},
	},
	{
		id: "bubble-cam",
		name: "Bubble Cam",
		category: "gameplay",
		description: "Full-screen gameplay with a round facecam",
		boxes: [
			{ id: "cam", label: "Bubble" },
			{ id: "game", label: "Background" },
		],
		texts: [],
		usesPeak: true,
		fonts: [FONTS.text(70, 900)],
		captions: {
			y: 740,
			style: captionLook({
				fontFamily: "Inter",
				fontSize: 66,
				highlightColor: "#C7A6FF",
				outline: 6,
				maxWordsPerLine: 4,
				lineHeight: 1.2,
			}),
		},
		draw(ctx, frame) {
			drawBox(ctx, frame, "game", 0, 0, W, H);
			const shade = ctx.createLinearGradient(0, 0, 0, 760);
			shade.addColorStop(0, "rgba(0,0,0,.55)");
			shade.addColorStop(1, "rgba(0,0,0,0)");
			ctx.fillStyle = shade;
			ctx.fillRect(0, 0, W, 760);

			const x = W / 2;
			const y = 390;
			const radius =
				205 * easeBack(frame.time / 0.35) * (1 + 0.22 * punch(frame.time, frame.peak, 0.5));
			if (radius <= 1) return;
			ctx.beginPath();
			ctx.arc(x, y, radius + 16 + 10 * Math.sin(frame.time * 3), 0, Math.PI * 2);
			ctx.fillStyle = "rgba(145,92,255,.45)";
			ctx.fill();
			drawBox(ctx, frame, "cam", x - radius, y - radius, radius * 2, radius * 2, { radius });
			ctx.beginPath();
			ctx.arc(x, y, radius, 0, Math.PI * 2);
			ctx.strokeStyle = "#A67BFF";
			ctx.lineWidth = 14;
			ctx.stroke();
		},
	},
	{
		id: "clean-title",
		name: "Clean Title",
		category: "gameplay",
		description: "The whole frame kept, blurred fill and a headline card",
		boxes: [{ id: "main", label: "Main video" }],
		texts: [{ id: "title", label: "Headline", placeholder: "What happens in this clip", multiline: true }],
		fonts: [FONTS.text(66, 900)],
		captions: {
			y: 1440,
			style: captionLook({
				fontFamily: "Inter",
				fontSize: 62,
				fontWeight: "700",
				highlightStyle: "none",
				outline: 5,
				textCase: "none",
				maxWordsPerLine: 5,
				lineHeight: 1.25,
			}),
		},
		draw(ctx, frame) {
			drawBlurredFill(ctx, frame);
			drawBox(ctx, frame, "main", 0, 656, W, 608);
			const lines = wrapText(ctx, templateText(frame, "title"), FONTS.text(66, 900), 860);
			if (lines.length > 0) {
				const progress = easeOut(frame.time / 0.5);
				const height = lines.length * 82 + 60;
				ctx.save();
				ctx.globalAlpha = progress;
				ctx.translate(0, (1 - progress) * -60);
				panel(ctx, 70, 606 - height, 940, height, 30, { color: "#fff" });
				lines.forEach((line, i) =>
					label(ctx, line, W / 2, 606 - height + 96 + i * 82, FONTS.text(66, 900), "#101114"),
				);
				ctx.restore();
			}
			ctx.fillStyle = "rgba(255,255,255,.25)";
			ctx.fillRect(0, 1264, W, 10);
			ctx.fillStyle = "#fff";
			ctx.fillRect(0, 1264, W * clamp(frame.time / frame.duration), 10);
		},
	},
	{
		id: "triple-strip",
		name: "Triple Strip",
		category: "gameplay",
		description: "Wide shot, reaction and action close-up stacked",
		boxes: [
			{ id: "main", label: "Top strip" },
			{ id: "cam", label: "Middle strip" },
			{ id: "game", label: "Bottom strip" },
		],
		texts: [],
		usesPeak: true,
		fonts: [FONTS.anton(120)],
		captions: {
			y: 1140,
			style: captionLook({ fontFamily: "Anton", fontWeight: "400", fontSize: 116, highlightColor: "#FF4D2E", outline: 12, maxWordsPerLine: 2 }),
		},
		draw(ctx, frame) {
			fill(ctx, "#0B0B0D");
			const slide = (delay: number) => (1 - easeOut((frame.time - delay) / 0.45)) * W;
			const zoom = 1 + 0.22 * punch(frame.time, frame.peak, 0.7);
			drawBox(ctx, frame, "main", -slide(0), 0, W, 610);
			drawBox(ctx, frame, "cam", slide(0.15), 628, W, 500, { zoom: 1.2 * zoom });
			drawBox(ctx, frame, "game", -slide(0.3), 1146, W, 774, { zoom: 1.3 * zoom });
		},
	},
	{
		id: "whip-switch",
		name: "Whip Switch",
		category: "gameplay",
		description: "Full-screen cuts between player and game with whip pans",
		boxes: [
			{ id: "cam", label: "Player shots" },
			{ id: "game", label: "Game shots" },
		],
		texts: [],
		fonts: [FONTS.block(150)],
		captions: {
			y: 1400,
			style: captionLook({
				presetId: "single-bold",
				highlightStyle: "karaoke-scale",
				fontFamily: "Archivo Black",
				fontWeight: "400",
				fontSize: 150,
				highlightColor: "#FFFFFF",
				outline: 13,
				maxWordsPerLine: 1,
			}),
		},
		draw(ctx, frame) {
			const { index, elapsed } = shotAt(frame.time, WHIP_SHOTS);
			const shot = (number: number, x: number, blur: number, age: number) =>
				drawBox(ctx, frame, number % 2 ? "game" : "cam", x, 0, W, H, {
					zoom: 1.02 + 0.04 * age,
					filter: blur > 1 ? `blur(${blur.toFixed(1)}px)` : undefined,
				});
			const whip = elapsed / 0.22;
			if (index === 0 || whip >= 1) {
				shot(index, 0, 0, elapsed);
				return;
			}
			const progress = easeInOut(whip);
			const direction = index % 2 ? 1 : -1;
			const blur = Math.sin(progress * Math.PI) * 26;
			const previousLength = WHIP_SHOTS[(index - 1) % WHIP_SHOTS.length]!;
			shot(index - 1, -progress * W * direction, blur, previousLength);
			shot(index, (1 - progress) * W * direction, blur, elapsed);
		},
	},
	{
		id: "instant-replay",
		name: "Instant Replay",
		category: "gameplay",
		description: "Rewinds at the big moment and plays it again in slow motion",
		boxes: [
			{ id: "game", label: "Main video" },
			{ id: "cam", label: "Corner during the replay" },
		],
		texts: [{ id: "replay", label: "Replay label", placeholder: "REPLAY" }],
		usesPeak: true,
		fonts: [FONTS.bold(96), FONTS.text(260, 900)],
		captions: { y: 1280, style: captionLook({ fontSize: 92, highlightColor: CYAN, outline: 11, maxWordsPerLine: 2 }) },
		sourceTime({ time, duration, peak }) {
			const start = replayStart(peak, duration);
			const elapsed = time - start;
			if (elapsed < 0 || elapsed >= replayLength) return time;
			if (elapsed < REPLAY.rewind) return Math.max(0, start - (elapsed / REPLAY.rewind) * REPLAY.back);
			return Math.max(0, start - REPLAY.back + (elapsed - REPLAY.rewind) * REPLAY.slow);
		},
		draw(ctx, frame) {
			const { time } = frame;
			const start = replayStart(frame.peak, frame.duration);
			const rewinding = time >= start && time < start + REPLAY.rewind;
			const slow = time - start - REPLAY.rewind;
			const replaying = slow >= 0 && time < start + replayLength;

			drawBox(ctx, frame, "game", 0, 0, W, H, {
				zoom: replaying ? 1.1 + 0.25 * easeInOut(slow / 2) : 1,
				filter: rewinding ? "grayscale(.7) contrast(1.3)" : undefined,
			});
			if (rewinding) {
				ctx.fillStyle = "rgba(0,0,0,.28)";
				for (let y = 0; y < H; y += 9) ctx.fillRect(0, y, W, 3);
				ctx.fillStyle = "rgba(255,255,255,.3)";
				for (let i = 0; i < 6; i++) ctx.fillRect(0, noise(i + Math.floor(time * 20)) * H, W, 14);
				ctx.fillStyle = "#fff";
				for (const x of [330, 550]) {
					ctx.beginPath();
					ctx.moveTo(x, 960);
					ctx.lineTo(x + 200, 840);
					ctx.lineTo(x + 200, 1080);
					ctx.fill();
				}
			}
			if (replaying) {
				const progress = easeOut(slow / 0.4);
				drawBox(ctx, frame, "cam", 720, 370, 310, 310, { radius: 24 });
				panel(ctx, 720, 370, 310, 310, 24, { stroke: CYAN, lineWidth: 8 });
				ctx.save();
				ctx.transform(1, 0, -0.2, 1, 0, 0);
				panel(ctx, 150, 190, 560 * progress, 116, 0, { color: CYAN });
				ctx.restore();
				label(ctx, templateText(frame, "replay") || "REPLAY", 140, 274, FONTS.bold(66), "#04241F", {
					align: "left",
					alpha: progress,
					maxWidth: 480,
				});
			}
			flash(ctx, time, start + REPLAY.rewind);
			flash(ctx, time, start + replayLength);
		},
	},
	{
		id: "versus",
		name: "Versus",
		category: "gameplay",
		description: "Diagonal face-off between player and game",
		boxes: [
			{ id: "cam", label: "Top side" },
			{ id: "game", label: "Bottom side" },
		],
		texts: [
			{ id: "left", label: "Top name", placeholder: "Player" },
			{ id: "right", label: "Bottom name", placeholder: "Opponent" },
		],
		fonts: [FONTS.anton(130)],
		captions: { y: 1380, style: captionLook({ fontFamily: "Anton", fontWeight: "400", fontSize: 96, outline: 10 }) },
		draw(ctx, frame) {
			const progress = easeOut(frame.time / 0.35);
			fill(ctx, "#fff");
			const side = (id: "cam" | "game", corners: [number, number][], tint: string, from: number) => {
				ctx.save();
				ctx.translate((1 - progress) * W * from, 0);
				ctx.beginPath();
				corners.forEach(([x, y]) => ctx.lineTo(x, y));
				ctx.closePath();
				ctx.clip();
				drawBox(ctx, frame, id, 0, corners[0]![1] === 0 ? 0 : 800, W, 1120, { zoom: 1.05 });
				ctx.globalCompositeOperation = "soft-light";
				fill(ctx, tint);
				ctx.restore();
			};
			side("cam", [[0, 0], [W, 0], [W, 800], [0, 1120]], "#FF2A2A", -1);
			side("game", [[0, 1120], [W, 800], [W, H], [0, H]], "#1D5BFF", 1);
			ctx.strokeStyle = "#fff";
			ctx.lineWidth = 16;
			ctx.beginPath();
			ctx.moveTo(0, 1120);
			ctx.lineTo(W, 800);
			ctx.stroke();
			if (frame.time > 0.35) {
				const slam = easeOut((frame.time - 0.35) / 0.16);
				label(ctx, "VS", W / 2, 1050, FONTS.anton(260), "#FFE600", {
					stroke: "#111",
					lineWidth: 32,
					scale: 3 - 2 * slam,
					alpha: slam,
					rotate: -0.08,
				});
			}
			label(ctx, templateText(frame, "left").toUpperCase(), 50, 230, FONTS.anton(130), "#fff", {
				align: "left",
				stroke: "#B3000C",
				lineWidth: 22,
				alpha: progress,
				maxWidth: 980,
			});
			label(ctx, templateText(frame, "right").toUpperCase(), 1030, 1700, FONTS.anton(130), "#fff", {
				align: "right",
				stroke: "#0A2DA8",
				lineWidth: 22,
				alpha: progress,
				maxWidth: 980,
			});
			flash(ctx, frame.time, 0.5);
		},
	},
];
