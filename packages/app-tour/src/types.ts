import type { guides } from './steps';

export type TourId = keyof typeof guides;
export type TourPlacement = 'right' | 'left' | 'bottom' | 'top';

export interface TourStep {
  id: string;
  target?: string;
  title: string;
  body: string;
  hint: string;
  /** Practice scene coordinates in the original 1360 × 860 viewport. */
  scene?: string;
  box?: [number, number, number, number];
}

export interface TourDefinition {
  name: string;
  steps: TourStep[];
}

export const TOUR_VERSION = 'practice-v2';
export type CompletedTours = Partial<Record<TourId, string>>;
