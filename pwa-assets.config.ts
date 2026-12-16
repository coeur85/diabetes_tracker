import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

const INK = '#14212B';

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: {
      ...minimal2023Preset.maskable,
      resizeOptions: { ...minimal2023Preset.maskable.resizeOptions, background: INK },
    },
    apple: {
      ...minimal2023Preset.apple,
      resizeOptions: { ...minimal2023Preset.apple.resizeOptions, background: INK },
    },
  },
  images: ['public/icon.svg'],
});
