/**
 * Template picked while creating a project, waiting for the editor to open it. Not a URL
 * parameter: the layout remounts the editor whenever the address changes, and a reload
 * would apply the template again over later edits.
 */
const queued = new Map<string, string>();

export function queueTemplate(projectId: string, templateId: string | null): void {
	if (templateId) queued.set(projectId, templateId);
}

export function takeQueuedTemplate(projectId: string): string | null {
	const templateId = queued.get(projectId) ?? null;
	queued.delete(projectId);
	return templateId;
}
