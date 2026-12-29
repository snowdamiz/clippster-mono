import { captionLook } from "../caption-looks";
import {
	DESIGN_HEIGHT as H,
	DESIGN_WIDTH as W,
	FONTS,
	clamp,
	drawBox,
	easeBack,
	fill,
	grain,
	label,
	noise,
	panel,
	scratch,
	shotAt,
	templateText,
} from "../draw-kit";
import type { ClipTemplate } from "../types";

const TAPE_SHOTS = [7, 5];

export const RETRO_TEMPLATES: ClipTemplate[] = [
	{
		id: "arcade",
		name: "Arcade Cabinet",
		category: "retro",
		description: "A chunky pixel screen with neon and a combo counter",
		boxes: [
			{ id: "game", label: "Screen" },
			{ id: "cam", label: "Corner" },
		],
		texts: [{ id: "player", label: "Player name", placeholder: "PLAYER 1" }],
		usesPeak: true,
		fonts: [FONTS.pixel(56)],
		captions: {
			y: 1610,
			style: captionLook({ fontFamily: "Press Start 2P", fontWeight: "400", fontSize: 54, highlightColor: "#5CF2FF", outline: 7, maxWordsPerLine: 2, lineHeight: 1.4 }),
		},
		draw(ctx, frame) {
			const { time } = frame;
			fill(ctx, "#120A2A");
			for (let i = 0; i < 40; i++) {
				ctx.fillStyle = `hsla(${280 + i},90%,60%,.35)`;
				ctx.fillRect(noise(i) * W, (noise(i + 50) * H + time * 120) % H, 8, 8);
			}

			const screen = { x: 76, y: 386, width: 928, height: 1093 };
			const corner = { x: 110, y: 420, size: 270 };
			// Draw tiny, then enlarge without smoothing: that is what makes the pixels.
			const small = scratch("arcade", 128, 150);
			drawBox(small, { ...frame, onBox: undefined }, "game", 0, 0, 128, 150, { filter: "saturate(1.7) contrast(1.25)" });
			ctx.save();
			ctx.shadowColor = "#FF3DF0";
			ctx.shadowBlur = 60;
			panel(ctx, 60, 370, 960, 1125, 40, { color: "#FF3DF0" });
			ctx.shadowColor = "transparent";
			ctx.beginPath();
			ctx.roundRect(screen.x, screen.y, screen.width, screen.height, 28);
			ctx.clip();
			ctx.imageSmoothingEnabled = false;
			if (frame.onBox) {
				drawBox(ctx, frame, "game", screen.x, screen.y, screen.width, screen.height);
				drawBox(ctx, frame, "cam", corner.x, corner.y, corner.size, corner.size);
			}
			ctx.drawImage(small.canvas, 0, 0, 128, 150, screen.x, screen.y, screen.width, screen.height);
			const smallCam = scratch("arcade-cam", 54, 54);
			drawBox(smallCam, { ...frame, onBox: undefined }, "cam", 0, 0, 54, 54, { filter: "saturate(1.6) contrast(1.2)" });
			ctx.drawImage(smallCam.canvas, 0, 0, 54, 54, corner.x, corner.y, corner.size, corner.size);
			ctx.fillStyle = "rgba(0,0,0,.25)";
			for (let y = screen.y; y < screen.y + screen.height; y += 8) ctx.fillRect(screen.x, y, screen.width, 3);
			ctx.restore();

			label(ctx, (templateText(frame, "player") || "PLAYER 1").toUpperCase(), 90, 210, FONTS.pixel(40), "#FF4D6D", { align: "left", maxWidth: 900 });
			const seconds = Math.max(0, Math.ceil(frame.duration - time));
			label(ctx, `TIME ${String(seconds).padStart(3, "0")}`, 90, 290, FONTS.pixel(44), "#fff", { align: "left" });
			const age = time - frame.peak;
			if (age > 0 && age < 3) {
				label(ctx, `COMBO x${2 + Math.floor(age * 4)}`, W / 2, 960, FONTS.pixel(80), (time * 8) % 1 > 0.5 ? "#FFE600" : "#FF3DF0", {
					stroke: "#000",
					lineWidth: 20,
					scale: easeBack(age / 0.2),
					maxWidth: 860,
				});
			}
		},
	},
	{
		id: "camcorder",
		name: "Camcorder",
		category: "retro",
		description: "Handheld tape look with a viewfinder, date stamp and glitches",
		boxes: [
			{ id: "game", label: "First shot" },
			{ id: "cam", label: "Second shot" },
		],
		texts: [{ id: "date", label: "Date stamp", placeholder: "JUL 04 1998" }],
		fonts: [FONTS.terminal(120)],
		captions: {
			y: 1390,
			style: captionLook({ fontFamily: "VT323", fontWeight: "400", fontSize: 110, highlightStyle: "none", outline: 5, textCase: "none", lineHeight: 1 }),
		},
		draw(ctx, frame) {
			const { time } = frame;
			const top = 240;
			const height = 1440;
			const { index, elapsed } = shotAt(time, TAPE_SHOTS);
			const swayX = Math.sin(time * 1.9) * 14;
			const swayY = Math.cos(time * 2.7) * 10;
			fill(ctx, "#050505");
			ctx.save();
			ctx.beginPath();
			ctx.rect(0, top, W, height);
			ctx.clip();
			drawBox(ctx, frame, index % 2 ? "cam" : "game", swayX - 24, top + swayY - 20, W + 48, height + 40, {
				filter: "saturate(1.45) contrast(1.15) brightness(1.06) blur(2px)",
			});
			const tearing = index > 0 && elapsed < 0.25;
			for (let i = 0; tearing && i < 14; i++) {
				const step = Math.floor(time * 15);
				ctx.fillStyle = `rgba(255,255,255,${noise(i + step) * 0.7})`;
				ctx.fillRect(0, top + noise(i * 3 + step) * height, W, 6 + noise(i) * 40);
			}
			ctx.fillStyle = "rgba(0,0,0,.18)";
			for (let y = top; y < top + height; y += 6) ctx.fillRect(0, y, W, 2);
			grain(ctx, time, 0.28);
			ctx.restore();

			const shadow = "#000";
			if ((time * 1.2) % 1 > 0.4) {
				ctx.beginPath();
				ctx.arc(100, 330, 18, 0, Math.PI * 2);
				ctx.fillStyle = "#FF2020";
				ctx.fill();
			}
			label(ctx, "REC", 135, 350, FONTS.terminal(76), "#fff", { align: "left", shadow });
			for (let i = 0; i < 4; i++) {
				panel(ctx, 850 + i * 34, 306, 24, 44, 3, i < 3 ? { color: "#fff" } : { stroke: "#fff", lineWidth: 3 });
			}
			const clock = Math.floor(clamp(time, 0, 35999));
			const pad = (value: number) => String(value).padStart(2, "0");
			label(ctx, templateText(frame, "date").toUpperCase(), 80, 1560, FONTS.terminal(76), "#FFB23E", { align: "left", shadow, maxWidth: 900 });
			label(ctx, `0:${pad(Math.floor(clock / 60) % 60)}:${pad(clock % 60)}`, 80, 1630, FONTS.terminal(76), "#FFB23E", { align: "left", shadow });
		},
	},
];
