import { bidiOptions, containsArabic, isRtl, wrapShaped } from './arabic';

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

  it('skips Arabic-Indic digits and Arabic punctuation', () => {
    expect(isRtl('٢٠٠ rice, رز')).toBe(false);
    expect(isRtl('، (Toast) شاي')).toBe(false);
    expect(isRtl('٢ رز')).toBe(true);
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
  // A stand-in for jsPDF: every character is 1 unit wide.
  const doc = {
    getTextWidth: (text: string) => text.length,
    splitTextToSize: (text: string, width: number) => text.match(new RegExp(`.{1,${width}}`, 'g')),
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

  it('returns one empty line for empty text', () => {
    expect(wrapShaped(doc, '', 5, 5)).toEqual(['']);
  });
});
