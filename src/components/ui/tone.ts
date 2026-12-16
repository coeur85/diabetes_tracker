export type Tone = 'glucose' | 'insulin' | 'meal';

/** Full class names so Tailwind can see them. */
export const toneBg: Record<Tone, string> = {
  glucose: 'bg-glucose',
  insulin: 'bg-insulin',
  meal: 'bg-meal',
};

export const toneText: Record<Tone, string> = {
  glucose: 'text-glucose',
  insulin: 'text-insulin',
  meal: 'text-meal',
};
