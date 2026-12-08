import type { Person } from "@ctos/contract";

/** What the profiler shows for somebody the reader may not know. */
export const RESTRICTED_CARD_NAME = "Restricted, Restricted";
export const RESTRICTED_CARD_TITLE = "RESTRICTED";
/** What it shows for a face the server found but no profile answers to. */
export const UNREGISTERED_CARD_NAME = "Profile not registered in ctZNOS";
export const UNREGISTERED_CARD_TITLE = "FACIAL RECOGNITION FAILED";

/** All sizes are shares of the height of the video picture, as on the robot. */
export const PHOTO_SIZE = 0.2;
export const GAP = 0.008;
export const TEXT_COLUMN = 0.46;
export const HEADER_ROW = 0.042;
export const NAME_ROW = 0.054;
export const FACT_ROW = 0.042;
export const CODE_MARK_WIDTH = 0.012;
const SMALL_TEXT_SHARE = 0.55;
const SCALE_FOR_TWO = 0.75;
const SCALE_FOR_MORE = 0.6;

/** One strip of the card. markColor is the color of a clearance, which the others lack. */
export interface CardRow {
  text: string;
  isWhite: boolean;
  height: number;
  markColor?: string;
  /** Drawn white on red, for what the reader is not allowed to see. */
  isRed?: boolean;
  /** Share of the height the text takes, smaller for text that must fit a narrow column. */
  textShare?: number;
}

/** "Ada Martin" becomes "Martin, Ada". The first word is taken as the given name. */
export function surnameFirst(name: string): string {
  const space = name.indexOf(" ");
  return space < 0 ? name : `${name.slice(space + 1)}, ${name.slice(0, space)}`;
}

/** The strips of the card, in the order and wording of the robot. */
export function cardRows(person: Person): CardRow[] {
  if (person.restricted) {
    return [
      { text: RESTRICTED_CARD_NAME, isWhite: true, height: NAME_ROW, isRed: true },
      { text: RESTRICTED_CARD_TITLE, isWhite: true, height: NAME_ROW, isRed: true },
    ];
  }
  return [
    { text: surnameFirst(person.name), isWhite: true, height: NAME_ROW },
    ...(person.title ? [{ text: person.title, isWhite: true, height: NAME_ROW }] : []),
    { text: `Role: ${person.role}`, isWhite: false, height: FACT_ROW },
    ...person.departments.map((department) => ({ text: department, isWhite: false, height: FACT_ROW })),
    ...(person.clearances ?? []).map((clearance) => ({
      text: `${clearance.code} ${clearance.name}${clearance.site ? ` · ${clearance.site}` : ""}`,
      isWhite: false,
      height: FACT_ROW,
      markColor: clearance.color,
    })),
  ];
}

/** The strips for a face nobody is registered for. */
export function unregisteredRows(): CardRow[] {
  return [
    // Longer than a name, so the text is smaller to stay on one line.
    { text: UNREGISTERED_CARD_NAME, isWhite: true, height: FACT_ROW, textShare: SMALL_TEXT_SHARE },
    { text: UNREGISTERED_CARD_TITLE, isWhite: true, height: FACT_ROW },
  ];
}

/** Cards shrink as more people are in view, so they do not cover each other. */
export function cardScale(knownCount: number): number {
  if (knownCount <= 1) return 1;
  return knownCount === 2 ? SCALE_FOR_TWO : SCALE_FOR_MORE;
}

export function cardSize(rows: CardRow[]): { width: number; height: number } {
  const textHeight = rows.reduce((sum, row) => sum + row.height, 0);
  return { width: PHOTO_SIZE + GAP + TEXT_COLUMN, height: HEADER_ROW + GAP + Math.max(PHOTO_SIZE, textHeight) };
}

/**
 * Where the card goes, in the units of the picture: under the face and level with its left edge, or
 * above it when there is no room below, and always inside the picture.
 */
export function cardPlace(
  face: { left: number; top: number; bottom: number },
  card: { width: number; height: number },
  picture: { width: number; height: number },
): { left: number; top: number } {
  const below = face.bottom + GAP * picture.height;
  const hasRoomBelow = below + card.height <= picture.height;
  const top = hasRoomBelow ? below : face.top - GAP * picture.height - card.height;
  return {
    left: Math.max(0, Math.min(face.left, picture.width - card.width)),
    top: Math.max(0, Math.min(top, picture.height - card.height)),
  };
}
