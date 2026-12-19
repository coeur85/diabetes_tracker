import { bidiOptions, containsArabic, isRtl } from './arabic';

describe('containsArabic', () => {
  it('detects Arabic letters anywhere in the text', () => {
    expect(containsArabic('Toast, شاي')).toBe(true);
    expect(containsArabic('رز')).toBe(true);
  });

  it('is false for Latin text and digits', () => {
    expect(containsArabic('Toast, 2 eggs (large)')).toBe(false);
  });
});

describe('isRtl', () => {
  it('follows the first letter, skipping digits and punctuation', () => {
    expect(isRtl('200 رز, rice')).toBe(true);
    expect(isRtl('(Toast) شاي')).toBe(false);
  });

  it('is left to right without letters', () => {
    expect(isRtl('2, 3')).toBe(false);
  });
});

describe('bidiOptions', () => {
  it('asks for logical input reordered to left-to-right visual output', () => {
    expect(bidiOptions(true)).toMatchObject({
      isInputVisual: false,
      isInputRtl: true,
      isOutputVisual: true,
      isOutputRtl: false,
    });
  });
});
