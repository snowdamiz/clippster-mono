import { getCreatorProfileByProjectId } from "@/services/database/creator-profiles";
import type { ClipTemplateState } from "./types";

/**
 * Remembers where the facecam and gameplay sit, so the next clip from the same VOD or
 * creator starts out right. Convenience only: losing it just means detecting again.
 */
type Regions = ClipTemplateState["regions"];

const STORAGE_KEY = "clippster:template-regions";
const MAX_ENTRIES = 200;

function read(): Record<string, Regions> {
	try {
		return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, Regions>;
	} catch {
		return {};
	}
}

async function creatorKey(sourceProjectId: string): Promise<string | null> {
	const creator = await getCreatorProfileByProjectId(sourceProjectId).catch(() => null);
	return creator ? `creator:${creator.id}` : null;
}

export async function recallRegions(sourceProjectId: string | null | undefined): Promise<Regions | null> {
	if (!sourceProjectId) return null;
	const saved = read();
	const vod = saved[`vod:${sourceProjectId}`];
	if (vod) return vod;
	const key = await creatorKey(sourceProjectId);
	return (key && saved[key]) || null;
}

export async function rememberRegions(sourceProjectId: string | null | undefined, regions: Regions): Promise<void> {
	if (!sourceProjectId) return;
	const keys = [`vod:${sourceProjectId}`, await creatorKey(sourceProjectId)];
	const saved = read();
	for (const key of keys) {
		if (!key) continue;
		// Re-insert so the oldest entries stay first and are the ones dropped.
		delete saved[key];
		saved[key] = regions;
	}
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(Object.entries(saved).slice(-MAX_ENTRIES))));
	} catch {
		// Storage is full or blocked.
	}
}
