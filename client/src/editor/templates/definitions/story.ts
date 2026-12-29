import { captionLook } from "../caption-looks";
import {
	DESIGN_HEIGHT as H,
	DESIGN_WIDTH as W,
	FONTS,
	clamp,
	drawBlurredFill,
	drawBox,
	easeBack,
	easeOut,
	fill,
	flash,
	grain,
	label,
	panel,
	penLine,
	penRing,
	shotAt,
	templateText,
	typed,
	windowStart,
	wrapText,
} from "../draw-kit";
import type { ClipTemplate, TemplateContext, TemplateFrame } from "../types";

const FREEZE_LENGTH = 2.1;
const freezeStart = (peak: number, duration: number) => windowStart(peak, FREEZE_LENGTH, duration);

const DOCUMENTARY_SHOTS = [6, 4.5];
const FREEZE_MARK = { x: 540, y: 1200 };
const PAPER_MARK = { x: 670, y: 1260 };
const PAPER_INK = "#22324A";
const PAPER_RED = "#E5533D";

function tapedPhoto(
	ctx: TemplateContext,
	frame: TemplateFrame,
	photo: { box: "cam" | "game"; at: number; x: number; y: number; width: number; height: number; tilt: number },
): void {
	if (frame.time < photo.at) return;
	const { width, height } = photo;
	const progress = easeBack((frame.time - photo.at) / 0.32);
	ctx.save();
	ctx.translate(photo.x + width / 2, photo.y + height / 2 - (1 - progress) * 120);
	ctx.rotate(photo.tilt + (1 - progress) * 0.12);
	ctx.shadowColor = "rgba(60,45,20,.35)";
	ctx.shadowBlur = 26;
	ctx.shadowOffsetY = 12;
	ctx.fillStyle = "#fff";
	ctx.fillRect(-width / 2 - 18, -height / 2 - 18, width + 36, height + 36);
	ctx.shadowColor = "transparent";
	drawBox(ctx, frame, photo.box, -width / 2, -height / 2, width, height);
	ctx.fillStyle = "rgba(240,205,120,.78)";
	for (const side of [-1, 1]) {
		ctx.save();
		ctx.translate((side * width) / 2, -height / 2);
		ctx.rotate(side * 0.7);
		ctx.fillRect(-75, -22, 150, 44);
		ctx.restore();
	}
	ctx.restore();
}

export const STORY_TEMPLATES: ClipTemplate[] = [
	{
		id: "breaking-news",
		name: "Breaking News",
		category: "story",
		description: "Newsroom layout with a banner, headline and ticker",
		boxes: [
			{ id: "game", label: "Top screen" },
			{ id: "cam", label: "Bottom screen" },
		],
		texts: [
			{ id: "title", label: "Headline", placeholder: "What happens in this clip", multiline: true },
			{ id: "channel", label: "Channel name", placeholder: "CLIP NEWS" },
			{ id: "ticker", label: "Ticker", placeholder: "Leave empty to repeat the headline", optional: true },
		],
		fonts: [FONTS.bold(58), FONTS.anton(76), FONTS.serif(80), FONTS.text(42, 900)],
		captions: {
			y: 1290,
			style: captionLook({ fontFamily: "Inter", fontSize: 60, fontWeight: "800", highlightColor: "#FFCC00", outline: 6, textCase: "none", maxWordsPerLine: 4 }),
		},
		draw(ctx, frame) {
			const sky = ctx.createLinearGradient(0, 0, W, H);
			sky.addColorStop(0, "#0B2A66");
			sky.addColorStop(1, "#04102B");
			fill(ctx, sky);
			ctx.save();
			ctx.globalAlpha = 0.12;
			ctx.strokeStyle = "#8FB6FF";
			ctx.lineWidth = 3;
			for (let i = 0; i < 9; i++) {
				ctx.beginPath();
				ctx.ellipse(W / 2, 420, 120 + i * 90, 420, frame.time * 0.15 + i * 0.35, 0, Math.PI * 2);
				ctx.stroke();
			}
			ctx.restore();

			label(ctx, templateText(frame, "channel") || "CLIP NEWS", W / 2, 160, FONTS.serif(80), "#fff", { maxWidth: 960 });
			ctx.strokeStyle = "#fff";
			ctx.lineWidth = 6;
			drawBox(ctx, frame, "game", 40, 230, 1000, 620);
			ctx.strokeRect(40, 230, 1000, 620);
			drawBox(ctx, frame, "cam", 40, 880, 1000, 560);
			ctx.strokeRect(40, 880, 1000, 560);

			const title = templateText(frame, "title");
			ctx.save();
			ctx.translate((easeOut(frame.time / 0.4) - 1) * W, 0);
			ctx.fillStyle = "#D7141A";
			ctx.fillRect(0, 1370, 620, 92);
			label(ctx, "BREAKING NEWS", 40, 1438, FONTS.bold(58), "#fff", { align: "left", maxWidth: 545 });
			ctx.fillStyle = "#fff";
			ctx.fillRect(0, 1462, W, 190);
			const lines = wrapText(ctx, title.toUpperCase(), FONTS.anton(76), 1000, 2);
			lines.forEach((line, i) =>
				label(ctx, line, 40, (lines.length === 1 ? 1588 : 1546) + i * 84, FONTS.anton(76), "#0A1734", { align: "left" }),
			);
			ctx.restore();

			ctx.fillStyle = "#FFCC00";
			ctx.fillRect(0, 1652, W, 74);
			const ticker = templateText(frame, "ticker") || title;
			if (ticker) {
				const item = `${ticker.toUpperCase()}   •   `;
				ctx.font = FONTS.text(42, 900);
				const width = Math.max(1, ctx.measureText(item).width);
				const offset = (frame.time * 200) % width;
				for (let x = 40 - offset; x < W; x += width) {
					label(ctx, item, x, 1704, FONTS.text(42, 900), "#101010", { align: "left" });
				}
			}
		},
	},
	{
		id: "freeze-frame",
		name: "Yep, That's Me",
		category: "story",
		description: "Freezes on the big moment, circles it, then plays on",
		boxes: [{ id: "game", label: "Main video" }],
		texts: [
			{ id: "line1", label: "First line", placeholder: "Yep, that's me." },
			{ id: "line2", label: "Second line", placeholder: "You're probably wondering…" },
		],
		usesPeak: true,
		mark: FREEZE_MARK,
		markSeconds: FREEZE_LENGTH,
		fonts: [FONTS.marker(112)],
		captions: {
			y: 1560,
			style: captionLook({ fontFamily: "Permanent Marker", fontWeight: "400", fontSize: 92, highlightColor: "#FFE45C", outline: 10 }),
		},
		sourceTime({ time, duration, peak }) {
			const start = freezeStart(peak, duration);
			return time >= start && time < start + FREEZE_LENGTH ? start : time;
		},
		draw(ctx, frame) {
			const start = freezeStart(frame.peak, frame.duration);
			const age = frame.time - start;
			const frozen = age >= 0 && age < FREEZE_LENGTH;
			drawBox(ctx, frame, "game", 0, 0, W, H, {
				zoom: frozen ? 1.08 + 0.02 * age : 1,
				filter: frozen ? "grayscale(1) contrast(1.25) sepia(.25)" : undefined,
			});
			if (frozen) {
				const mark = frame.state.mark ?? FREEZE_MARK;
				ctx.strokeStyle = "#fff";
				ctx.lineWidth = 34;
				ctx.strokeRect(17, 17, W - 34, H - 34);
				penLine(ctx, penRing(mark, 300, 200), "#FF2D2D", 20, age / 0.45);
				if (age > 0.7) {
					label(ctx, templateText(frame, "line1") || "Yep, that's me.", W / 2, 470, FONTS.marker(112), "#fff", {
						stroke: "#000",
						lineWidth: 20,
						rotate: -0.05,
						scale: easeOut((age - 0.7) / 0.2),
						maxWidth: 960,
					});
				}
				if (age > 1.2) {
					label(ctx, templateText(frame, "line2"), W / 2, 600, FONTS.marker(72), "#FFE45C", {
						stroke: "#000",
						lineWidth: 16,
						rotate: -0.05,
						maxWidth: 960,
					});
				}
			}
			flash(ctx, frame.time, start, "#fff", 0.25);
		},
	},
	{
		id: "paperboard",
		name: "Paperboard",
		category: "story",
		description: "Taped photos on cream card, explained with a marker",
		boxes: [
			{ id: "cam", label: "Top photo" },
			{ id: "game", label: "Bottom photo" },
		],
		texts: [
			{ id: "title", label: "Headline", placeholder: "What happens in this clip", multiline: true },
			{ id: "note", label: "Marker note", placeholder: "right here!" },
		],
		usesPeak: true,
		mark: PAPER_MARK,
		fonts: [FONTS.marker(86)],
		captions: {
			y: 1690,
			style: captionLook({
				fontFamily: "Permanent Marker",
				fontWeight: "400",
				fontSize: 88,
				color: PAPER_INK,
				highlightColor: PAPER_RED,
				outline: 0,
			}),
		},
		draw(ctx, frame) {
			const { time } = frame;
			fill(ctx, "#F3EAD6");
			ctx.strokeStyle = "rgba(70,120,170,.16)";
			ctx.lineWidth = 3;
			for (let y = 150; y < H; y += 74) {
				ctx.beginPath();
				ctx.moveTo(0, y);
				ctx.lineTo(W, y);
				ctx.stroke();
			}
			grain(ctx, 0, 0.16, "multiply");

			const lines = wrapText(ctx, templateText(frame, "title"), FONTS.marker(86), 900, 2);
			lines.forEach((line, i) =>
				label(ctx, typed(line, time - i * 0.5, 26), 80, 240 + i * 104, FONTS.marker(86), PAPER_INK, { align: "left" }),
			);
			if (lines.length > 0) {
				const underline = 262 + (lines.length - 1) * 104;
				penLine(
					ctx,
					Array.from({ length: 40 }, (_, i) => ({ x: 80 + i * 13, y: underline + Math.sin(i * 0.8) * 5 })),
					"#FFB52E",
					16,
					(time - 0.9) / 0.3,
				);
			}

			tapedPhoto(ctx, frame, { box: "cam", at: 0, x: 90, y: 470, width: 600, height: 440, tilt: -0.03 });
			tapedPhoto(ctx, frame, { box: "game", at: 0.6, x: 360, y: 1010, width: 620, height: 500, tilt: 0.03 });

			const arrow = (time - 1.1) / 0.35;
			penLine(
				ctx,
				Array.from({ length: 30 }, (_, i) => ({ x: 770 + Math.sin((i / 29) * 2.6) * 170, y: 640 + (i / 29) * 330 })),
				PAPER_RED,
				14,
				arrow,
			);
			if (arrow >= 1) {
				penLine(ctx, [{ x: 800, y: 905 }, { x: 856, y: 978 }, { x: 908, y: 900 }], PAPER_RED, 14);
			}
			if (time > frame.peak) {
				penLine(ctx, penRing(frame.state.mark ?? PAPER_MARK, 190, 125), PAPER_RED, 14, (time - frame.peak) / 0.4);
				label(ctx, templateText(frame, "note") || "right here!", 36, 1120, FONTS.marker(56), PAPER_RED, {
					align: "left",
					rotate: -0.1,
					scale: easeBack((time - frame.peak - 0.3) / 0.2),
					maxWidth: 310,
				});
			}
		},
	},
	{
		id: "documentary",
		name: "Documentary",
		category: "story",
		description: "Cinema bars, film grade and quiet serif subtitles",
		boxes: [
			{ id: "game", label: "Scene shots" },
			{ id: "cam", label: "Person shots" },
		],
		texts: [
			{ id: "place", label: "Place", placeholder: "Where this happened" },
			{ id: "when", label: "Time", placeholder: "When it happened" },
		],
		fonts: [FONTS.serif(64), FONTS.bold(42, 700)],
		captions: {
			y: 1610,
			style: captionLook({
				fontFamily: "Playfair Display",
				fontStyle: "italic",
				fontSize: 62,
				highlightStyle: "none",
				color: "#F1E8D2",
				outline: 0,
				textCase: "none",
				maxWordsPerLine: 4,
				lineHeight: 1.25,
			}),
		},
		draw(ctx, frame) {
			const top = 430;
			const height = 1060;
			const { index, elapsed } = shotAt(frame.time, DOCUMENTARY_SHOTS);
			const length = DOCUMENTARY_SHOTS[index % DOCUMENTARY_SHOTS.length]!;
			fill(ctx, "#000");
			drawBox(ctx, frame, index % 2 ? "cam" : "game", 0, top, W, height, {
				zoom: 1.03 + 0.02 * elapsed,
				filter: "saturate(.55) contrast(1.18) sepia(.28) brightness(.92)",
			});
			const fade = Math.max(index > 0 ? 1 - elapsed / 0.3 : 0, 1 - (length - elapsed) / 0.3);
			if (fade > 0) {
				ctx.fillStyle = `rgba(0,0,0,${clamp(fade)})`;
				ctx.fillRect(0, top, W, height);
			}
			ctx.save();
			ctx.beginPath();
			ctx.rect(0, top, W, height);
			ctx.clip();
			grain(ctx, frame.time, 0.1);
			ctx.restore();
			const alpha = clamp((frame.time - 0.3) / 0.5) * (1 - clamp((frame.time - 3.2) / 0.5));
			label(ctx, templateText(frame, "place").toUpperCase(), 70, 560, FONTS.bold(42, 700), "#fff", { align: "left", alpha, maxWidth: 900 });
			label(ctx, templateText(frame, "when"), 70, 612, FONTS.bold(34, 500), "#D8CDB5", { align: "left", alpha, maxWidth: 900 });
		},
	},
	{
		id: "now-playing",
		name: "Now Playing",
		category: "story",
		description: "A music-player screen with the clip as the cover art",
		boxes: [{ id: "game", label: "Cover" }],
		texts: [
			{ id: "title", label: "Track name", placeholder: "What happens in this clip" },
			{ id: "artist", label: "Artist", placeholder: "Your name or channel" },
		],
		fonts: [FONTS.text(52, 900)],
		captions: {
			y: 1390,
			style: captionLook({ fontFamily: "Inter", fontSize: 84, outline: 0, textCase: "none", color: "#FFFFFF99", highlightColor: "#FFFFFF" }),
		},
		draw(ctx, frame) {
			drawBlurredFill(ctx, frame, 0.5);
			label(ctx, "NOW PLAYING", W / 2, 190, FONTS.text(34), "rgba(255,255,255,.7)");
			ctx.save();
			ctx.translate(W / 2, 620);
			const pulse = 1 + 0.012 * Math.sin(frame.time * 6);
			ctx.scale(pulse, pulse);
			ctx.shadowColor = "rgba(0,0,0,.5)";
			ctx.shadowBlur = 70;
			ctx.shadowOffsetY = 24;
			panel(ctx, -380, -380, 760, 760, 36, { color: "#000" });
			ctx.shadowColor = "transparent";
			drawBox(ctx, frame, "game", -380, -380, 760, 760, { radius: 36 });
			ctx.restore();
			label(ctx, templateText(frame, "title"), 90, 1130, FONTS.text(52, 900), "#fff", { align: "left", maxWidth: 900 });
			label(ctx, templateText(frame, "artist"), 90, 1190, FONTS.text(40, 500), "rgba(255,255,255,.65)", { align: "left", maxWidth: 900 });

			const progress = clamp(frame.time / frame.duration);
			panel(ctx, 90, 1620, 900, 12, 6, { color: "rgba(255,255,255,.28)" });
			panel(ctx, 90, 1620, Math.max(12, 900 * progress), 12, 6, { color: "#fff" });
			ctx.fillStyle = "#fff";
			ctx.beginPath();
			ctx.arc(90 + 900 * progress, 1626, 17, 0, Math.PI * 2);
			ctx.fill();
			panel(ctx, 505, 1700, 24, 86, 6, { color: "#fff" });
			panel(ctx, 551, 1700, 24, 86, 6, { color: "#fff" });
			for (const side of [-1, 1]) {
				ctx.beginPath();
				ctx.moveTo(W / 2 + side * 180, 1708);
				ctx.lineTo(W / 2 + side * 240, 1743);
				ctx.lineTo(W / 2 + side * 180, 1778);
				ctx.fill();
				ctx.fillRect(W / 2 + side * 246 - 5, 1708, 10, 70);
			}
		},
	},
];
