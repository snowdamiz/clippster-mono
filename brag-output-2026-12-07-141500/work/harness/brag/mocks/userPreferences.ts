const s = { toastEnabled: true, toastDuration: 5000, toastSoundEnabled: false, toastBackgroundEnabled: false, toastPosition: 'bottom-right', use24HourTime: false, is24Hour: false, timeFormat: '12h', isCategoryEnabled: () => true };
export const useUserPreferencesStore = () => s;
export type ToastCategory = string;
