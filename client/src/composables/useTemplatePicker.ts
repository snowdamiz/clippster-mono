import { ref } from 'vue';

/** A template id, or null when the user backed out. */
export type TemplateChoice = string | null;

/** Lets a click handler wait for TemplatePickerDialog, instead of splitting it across events. */
export function useTemplatePicker() {
  const open = ref(false);
  const clipTitle = ref('');
  let resolveChoice: ((choice: TemplateChoice) => void) | null = null;

  function choose(choice: TemplateChoice) {
    open.value = false;
    resolveChoice?.(choice);
    resolveChoice = null;
  }

  function pickTemplate(title: string): Promise<TemplateChoice> {
    choose(null);
    clipTitle.value = title;
    open.value = true;
    return new Promise((resolve) => {
      resolveChoice = resolve;
    });
  }

  return { isTemplatePickerOpen: open, templatePickerClip: clipTitle, pickTemplate, chooseTemplate: choose };
}
