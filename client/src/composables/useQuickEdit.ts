import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { getCreatorSkillEdit, selectCreatorSkillVersion } from '@/services/database/creator-skill-edits';

/** What the user picked in Quick Edits, or null when they backed out. */
export type QuickEditChoice = { kind: 'ai' } | { kind: 'template'; templateId: string } | null;

export interface QuickEditClip {
  id: string;
  title: string;
}

/**
 * Quick Edits: a clip's finished AI edit, or a template to apply. Drives QuickEditDialog and
 * lets the click handler wait for the choice.
 */
export function useQuickEdit() {
  const router = useRouter();
  const quickEditClip = ref<QuickEditClip | null>(null);
  let resolveChoice: ((choice: QuickEditChoice) => void) | null = null;

  function chooseQuickEdit(choice: QuickEditChoice) {
    quickEditClip.value = null;
    resolveChoice?.(choice);
    resolveChoice = null;
  }

  function pick(clip: QuickEditClip): Promise<QuickEditChoice> {
    chooseQuickEdit(null);
    quickEditClip.value = clip;
    return new Promise((resolve) => {
      resolveChoice = resolve;
    });
  }

  async function openAiEdit(clipId: string) {
    const edit = await getCreatorSkillEdit(clipId);
    if (!edit?.aiSessionId) return;
    await selectCreatorSkillVersion(clipId, 'edited');
    await router.push({ path: '/ai-video/session', query: { session: String(edit.aiSessionId) } });
  }

  async function startQuickEdit(clip: QuickEditClip, openWithTemplate: (templateId: string) => Promise<void>) {
    const choice = await pick(clip);
    if (choice?.kind === 'ai') await openAiEdit(clip.id);
    if (choice?.kind !== 'template') return;
    // From here on Edit clip should lead to the template, not back to the AI edit
    if (await getCreatorSkillEdit(clip.id)) await selectCreatorSkillVersion(clip.id, 'raw');
    await openWithTemplate(choice.templateId);
  }

  return { quickEditClip, chooseQuickEdit, startQuickEdit };
}
