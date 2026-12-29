/**
 * Create Sentence draft rules.
 *
 * Limits mirror the backend phrase contract (`backend/app/routers/phrases.py`):
 * max 200 normalized characters and max 32 syllables. The backend remains the
 * authority and re-validates every `POST /api/v1/phrases` request.
 *
 * Syllable counting mirrors the backend's deterministic spelling heuristic
 * (Unicode word tokens + orthographic vowel groups) so the live counter tracks
 * what the user is typing. The backend may syllabify with a lexicon/G2P, so the
 * UI labels the count as an estimate and still surfaces server validation errors.
 */

export const MIN_BPM = 25;
export const MAX_BPM = 70;
export const DEFAULT_BPM = 55;
export const MAX_PHRASE_SYLLABLES = 32;
export const MAX_PHRASE_CHARACTERS = 200;

export const BPM_OPTIONS: readonly number[] = Array.from(
  { length: MAX_BPM - MIN_BPM + 1 },
  (_, index) => MIN_BPM + index
);

export type PhraseDraftIssue =
  | 'empty'
  | 'invalid-character'
  | 'too-long'
  | 'no-syllables'
  | 'too-many-syllables';

export type PhraseDraftAnalysis = {
  normalizedText: string;
  characterCount: number;
  syllableCount: number;
  maxCharacters: number;
  maxSyllables: number;
  issue: PhraseDraftIssue | null;
  isValid: boolean;
  guidance: string;
};

const UNICODE_LETTER_PATTERN = (() => {
  try {
    return new RegExp('\\p{L}', 'u');
  } catch {
    return null;
  }
})();

const VOWEL_BASES = new Set(['a', 'e', 'i', 'o', 'u', 'y']);

function isLetter(character: string): boolean {
  if (!character) return false;
  if (UNICODE_LETTER_PATTERN) return UNICODE_LETTER_PATTERN.test(character);
  // Fallback for runtimes without Unicode property escapes.
  return character.toLowerCase() !== character.toUpperCase();
}

function isVowelLetter(character: string): boolean {
  if (!character) return false;
  const decomposed = character.normalize('NFD');
  const base = (decomposed[0] ?? character).toLowerCase();
  return VOWEL_BASES.has(base);
}

/** Mirrors backend `_normalize_text`: trim and collapse whitespace. */
export function normalizePhraseText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

/** Mirrors backend `_WORD_RE`: Unicode letters with inner apostrophes/hyphens. */
function tokenizeWords(text: string): string[] {
  const characters = Array.from(text);
  const words: string[] = [];
  let index = 0;

  while (index < characters.length) {
    if (!isLetter(characters[index])) {
      index += 1;
      continue;
    }

    let word = characters[index];
    index += 1;

    while (index < characters.length) {
      const character = characters[index];
      if (isLetter(character)) {
        word += character;
        index += 1;
        continue;
      }

      const connector = character;
      const next = characters[index + 1];
      if (
        (connector === '-' || connector === "'" || connector === '’') &&
        next !== undefined &&
        isLetter(next)
      ) {
        word += connector + next;
        index += 2;
        continue;
      }
      break;
    }

    words.push(word);
  }

  return words;
}

function countWordSyllables(word: string): number {
  const characters = Array.from(word);
  let groups = 0;
  let insideVowelGroup = false;

  for (const character of characters) {
    const isVowel = isVowelLetter(character);
    if (isVowel && !insideVowelGroup) groups += 1;
    insideVowelGroup = isVowel;
  }

  return Math.max(1, groups);
}

export function countSyllables(text: string): number {
  return tokenizeWords(text).reduce((total, word) => total + countWordSyllables(word), 0);
}

function guidanceForIssue(
  issue: PhraseDraftIssue | null,
  characterCount: number,
  syllableCount: number
): string {
  switch (issue) {
    case 'empty':
      return '';
    case 'invalid-character':
      return 'Unsupported characters.';
    case 'too-long':
      return `Too long by ${characterCount - MAX_PHRASE_CHARACTERS} characters.`;
    case 'no-syllables':
      return 'Add a word with a syllable.';
    case 'too-many-syllables':
      return `Too many syllables — remove ${syllableCount - MAX_PHRASE_SYLLABLES}.`;
    default:
      return '';
  }
}

export function analyzePhraseDraft(text: string): PhraseDraftAnalysis {
  const normalizedText = normalizePhraseText(text);
  const characterCount = Array.from(normalizedText).length;
  const syllableCount = countSyllables(normalizedText);

  let issue: PhraseDraftIssue | null = null;
  if (!normalizedText) {
    issue = 'empty';
  } else if (normalizedText.includes('\0')) {
    issue = 'invalid-character';
  } else if (characterCount > MAX_PHRASE_CHARACTERS) {
    issue = 'too-long';
  } else if (syllableCount === 0) {
    issue = 'no-syllables';
  } else if (syllableCount > MAX_PHRASE_SYLLABLES) {
    issue = 'too-many-syllables';
  }

  return {
    normalizedText,
    characterCount,
    syllableCount,
    maxCharacters: MAX_PHRASE_CHARACTERS,
    maxSyllables: MAX_PHRASE_SYLLABLES,
    issue,
    isValid: issue === null,
    guidance: guidanceForIssue(issue, characterCount, syllableCount),
  };
}
