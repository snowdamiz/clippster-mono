export function useToast() { const f = (..._a: any[]) => ''; return { showToast: f, success: f, error: f, warning: f, info: f, toast: f }; }
export function useToastStore() { return { toasts: [], removeToast: () => {} }; }
