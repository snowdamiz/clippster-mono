import { ref } from 'vue';

/** A template id, null to edit without a template, or undefined when the user backed out. */
export type TemplateChoice = string | null | undefined;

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
    choose(undefined);
    clipTitle.value = title;
    open.value = true;
    return new Promise((resolve) => {
      resolveChoice = resolve;
    });
  }

  return { isTemplatePickerOpen: open, templatePickerClip: clipTitle, pickTemplate, chooseTemplate: choose };
}
