import type { CaptionStyle } from "../lib/timeline-captions";

/** Font size and outline are for a 1080x1920 canvas. An outline of 0 means none. */
export function captionLook(look: Partial<CaptionStyle> & { outline?: number }): CaptionStyle {
	const { outline = 9, ...style } = look;
	return {
		presetId: "karaoke",
		highlightStyle: "karaoke",
		highlightColor: "#FFE600",
		color: "#FFFFFF",
		backgroundColor: "transparent",
		fontSize: 84,
		fontFamily: "Montserrat",
		fontWeight: "900",
		fontStyle: "normal",
		// Keeps thick outlines of neighbouring words apart.
		letterSpacing: 2,
		lineHeight: 1.15,
		textCase: "uppercase",
		stroke: { color: "#000000", width: outline },
		maxWordsPerLine: 3,
		...style,
	};
}
