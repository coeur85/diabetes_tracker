import { bidiOptions, containsArabic, isRtl, wrapShaped } from './arabic';

describe('containsArabic', () => {
  it('detects Arabic letters anywhere in the text', () => {
    expect(containsArabic('Toast, شاي')).toBe(true);
    expect(containsArabic('رز')).toBe(true);
    // Arabic Extended-B (U+0870–U+089F).
    expect(containsArabic('rice \u0870')).toBe(true);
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

  it('skips Arabic-Indic digits and Arabic punctuation', () => {
    expect(isRtl('٢٠٠ rice, رز')).toBe(false);
    expect(isRtl('، (Toast) شاي')).toBe(false);
    expect(isRtl('٢ رز')).toBe(true);
    expect(isRtl('ـرز (rice)')).toBe(true);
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

describe('wrapShaped', () => {
  // A stand-in for jsPDF: every character is 1 unit wide. splitTextToSize must not be used, since it
  // measures Arabic unshaped.
  const doc = {
    getTextWidth: (text: string) => text.length,
    splitTextToSize: () => {
      throw new Error('splitTextToSize measures unshaped text');
    },
  } as never;

  it('fills lines up to the width, with a narrower first line', () => {
    expect(wrapShaped(doc, 'aa bb cc dd ee', 5, 8)).toEqual(['aa bb', 'cc dd ee']);
  });

  it('keeps every word, in order', () => {
    const text = 'one two three four five six';
    expect(wrapShaped(doc, text, 7, 9).join(' ')).toBe(text);
  });

  it('breaks a word wider than a line', () => {
    expect(wrapShaped(doc, 'ab abcdefgh', 4, 4)).toEqual(['ab', 'abcd', 'efgh']);
  });

  it('breaks a long word by the measured (shaped) width', () => {
    // Joined letters draw wider than their isolated forms: here each character is 2 units.
    const shaped = { getTextWidth: (text: string) => 2 * text.length } as never;
    const lines = wrapShaped(shaped, 'زهرةزهرةزهرة', 6, 6);
    expect(lines).toEqual(['زهر', 'ةزه', 'رةز', 'هرة']);
  });

  it('returns one empty line for empty text', () => {
    expect(wrapShaped(doc, '', 5, 5)).toEqual(['']);
  });
});
