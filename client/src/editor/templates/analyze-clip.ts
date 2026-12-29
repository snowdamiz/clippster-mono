import type { TemplateRegion } from "./types";

/** A face in one sampled frame, in 0..1 of the frame. */
export interface FaceBox extends TemplateRegion {
	/** Index of the frame it was seen in. */
	frame: number;
}

const SAME_PLACE = 0.06;

const median = (values: number[]) => {
	const sorted = [...values].sort((a, b) => a - b);
	return sorted[Math.floor(sorted.length / 2)]!;
};

/**
 * Turn faces from several frames into the facecam's area. A facecam stays put, while
 * faces in a game move, so the face seen in one place most often wins.
 */
export function facecamRegionFromFaces(
	faces: FaceBox[],
	frameCount: number,
	aspect: number,
): TemplateRegion | null {
	const center = (face: FaceBox) => ({ x: face.x + face.width / 2, y: face.y + face.height / 2 });
	let best: { faces: FaceBox[]; score: number } | null = null;
	for (const face of faces) {
		const at = center(face);
		const group = faces.filter((other) => {
			const c = center(other);
			return Math.abs(c.x - at.x) < SAME_PLACE && Math.abs(c.y - at.y) < SAME_PLACE;
		});
		const seen = new Set(group.map((other) => other.frame)).size;
		// On a tie, prefer a face near the edge: that is where facecams sit.
		const nearEdge = Math.abs(at.x - 0.5) > 0.2 || Math.abs(at.y - 0.5) > 0.2;
		const score = seen + (nearEdge ? 0.5 : 0);
		if (!best || score > best.score) best = { faces: group, score };
	}
	if (!best) return null;
	const seen = new Set(best.faces.map((face) => face.frame)).size;
	if (seen < Math.min(2, frameCount)) return null;

	const faceHeight = median(best.faces.map((face) => face.height));
	const x = median(best.faces.map((face) => center(face).x));
	const y = median(best.faces.map((face) => center(face).y));
	// A webcam shot is roughly 4:3 with the face filling about 40% of its height. The
	// detector boxes eyes to chin, so the head reaches a little higher than the box.
	const height = Math.min(1, faceHeight * 2.4);
	const width = Math.min(1, (height * (4 / 3)) / aspect);
	return {
		x: Math.min(1 - width, Math.max(0, x - width / 2)),
		y: Math.min(1 - height, Math.max(0, y - faceHeight * 0.1 - height / 2)),
		width,
		height,
	};
}

/**
 * Seconds of the strongest jump in loudness, which is where streamers react. Looks at a
 * half-second average so a single click or pop does not win.
 */
export function loudestMoment(peaks: number[], hz: number): number | null {
	const window = Math.max(1, Math.round(hz / 2));
	const edge = Math.round(hz);
	const average = (from: number) => {
		let sum = 0;
		for (let i = from; i < from + window; i++) sum += Math.abs(peaks[i] ?? 0);
		return sum / window;
	};
	let best: { index: number; score: number } | null = null;
	for (let i = edge; i + window + edge <= peaks.length; i++) {
		const loud = average(i);
		const score = loud + Math.max(0, loud - average(Math.max(0, i - window)));
		if (score > 0 && (!best || score > best.score + 1e-6)) best = { index: i, score };
	}
	return best ? best.index / hz : null;
}
