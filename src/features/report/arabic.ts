import type { jsPDF } from 'jspdf';

// Arabic, Arabic Supplement, Arabic Extended-A and the two presentation-form blocks.
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN = /[A-Za-z\u00C0-\u024F]/;

export const ARABIC_FONT = 'IBMPlexSansArabic';

export function containsArabic(text: string): boolean {
  return ARABIC.test(text);
}

/** True when the first strong (letter) character is Arabic, i.e. the text reads right to left. */
export function isRtl(text: string): boolean {
  for (const ch of text) {
    if (ARABIC.test(ch)) return true;
    if (LATIN.test(ch)) return false;
  }
  return false;
}

/**
 * Options for `doc.text` so jsPDF reorders logical-order text into the left-to-right visual order a PDF
 * needs. jsPDF shapes Arabic letters (joining forms) itself before this runs.
 */
export function bidiOptions(rtl: boolean) {
  return {
    isInputVisual: false,
    isInputRtl: rtl,
    isOutputVisual: true,
    isOutputRtl: false,
    isSymmetricSwapping: true,
  };
}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/**
 * Registers an Arabic-capable font (it also covers Latin) with the document. The built-in PDF fonts have
 * no Arabic glyphs. The font is a same-origin asset fetched only when a report contains Arabic.
 */
export async function addArabicFont(doc: jsPDF): Promise<void> {
  const { default: url } = await import('./fonts/IBMPlexSansArabic-Regular.ttf?url');
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Font request failed: ${response.status}`);
  doc.addFileToVFS(`${ARABIC_FONT}.ttf`, toBase64(await response.arrayBuffer()));
  doc.addFont(`${ARABIC_FONT}.ttf`, ARABIC_FONT, 'normal');
}
