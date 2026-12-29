/**
 * Visitor session notes stay a single string column (`adminNote`).
 * A colored note is JSON in that string: {"c":"rose","t":"..."}.
 * Older notes are plain text and are left unchanged.
 * Color ids are stored as-is — renaming one drops the color on existing notes.
 */

export const VISITOR_NOTE_COLOR_IDS = [
  "rose",
  "amber",
  "sky",
  "mint",
  "violet",
  "teal",
  "coral",
  "slate",
] as const;

export type VisitorNoteColorId = (typeof VISITOR_NOTE_COLOR_IDS)[number];

export type VisitorNoteTone = {
  id: VisitorNoteColorId;
  /** Pale dot in the picker. */
  swatch: string;
  bg: string;
  border: string;
  fg: string;
};

export const VISITOR_NOTE_TONES: Record<VisitorNoteColorId, VisitorNoteTone> = {
  rose: {
    id: "rose",
    swatch: "#F4C2CB",
    bg: "#F8D7DA",
    border: "#F0B4BA",
    fg: "#9F1239",
  },
  amber: {
    id: "amber",
    swatch: "#F8E0B0",
    bg: "#FDECC8",
    border: "#F3D48A",
    fg: "#92400E",
  },
  sky: {
    id: "sky",
    swatch: "#C5D9F6",
    bg: "#D6E6FA",
    border: "#B9D0F5",
    fg: "#1E3A8A",
  },
  mint: {
    id: "mint",
    swatch: "#C5E6D4",
    bg: "#D3F0E0",
    border: "#A9E0C2",
    fg: "#14532D",
  },
  violet: {
    id: "violet",
    swatch: "#DDD0F6",
    bg: "#E9D8FD",
    border: "#D4C0F5",
    fg: "#5B21B6",
  },
  teal: {
    id: "teal",
    swatch: "#C5E6E2",
    bg: "#CCF0ED",
    border: "#A7E0DA",
    fg: "#115E59",
  },
  coral: {
    id: "coral",
    swatch: "#F8D4C4",
    bg: "#FDE0D0",
    border: "#F6C7AE",
    fg: "#9A3412",
  },
  slate: {
    id: "slate",
    swatch: "#D5DCE4",
    bg: "#E4E9F0",
    border: "#CDD5E0",
    fg: "#1E293B",
  },
};

/** Plain-text notes (no color picked) still read as a note in the list. */
export const VISITOR_NOTE_NEUTRAL = {
  bg: "#F4F6F8",
  border: "#E3E8EF",
  fg: "#1C2433",
};

export type ParsedVisitorNote = {
  color: VisitorNoteColorId | null;
  text: string;
};

const MAX_NOTE_LENGTH = 500;

export function isVisitorNoteColorId(
  value: string,
): value is VisitorNoteColorId {
  return (VISITOR_NOTE_COLOR_IDS as readonly string[]).includes(value);
}

export function parseVisitorSessionNote(
  raw: string | null | undefined,
): ParsedVisitorNote {
  const value = raw?.trim() ?? "";
  if (!value) return { color: null, text: "" };
  if (value.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(value);
      if (
        parsed &&
        typeof parsed === "object" &&
        "t" in parsed &&
        typeof (parsed as { t: unknown }).t === "string"
      ) {
        const colorRaw = (parsed as { c?: unknown }).c;
        const color =
          typeof colorRaw === "string" && isVisitorNoteColorId(colorRaw)
            ? colorRaw
            : null;
        return { color, text: (parsed as { t: string }).t };
      }
    } catch {
      // A note that merely starts with "{" stays plain text.
    }
  }
  return { color: null, text: value };
}

export function serializeVisitorSessionNote(
  note: ParsedVisitorNote,
): string | null {
  const text = note.text.trim();
  if (!text && !note.color) return null;
  if (!note.color) return text.slice(0, MAX_NOTE_LENGTH);

  let body = text;
  while (true) {
    const encoded = JSON.stringify({ c: note.color, t: body });
    if (encoded.length <= MAX_NOTE_LENGTH) return encoded;
    if (!body) return JSON.stringify({ c: note.color, t: "" });
    body = body.slice(0, -1);
  }
}
