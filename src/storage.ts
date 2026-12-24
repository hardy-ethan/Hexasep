import { boardSize, type Slots } from "./puzzle.ts";

// This key predates the rename to Hexasep. Changing it would lose saved games.
const storageKey = "hexsep.v1";
const savedMoveLimit = 40;

function parseMarks(value: unknown): [number, number][] {
  const marks: [number, number][] = [];
  if (!Array.isArray(value)) return marks;

  for (const entry of value) {
    if (!Array.isArray(entry)) continue;
    const [id, mark] = entry;
    if (!Number.isInteger(id) || id < 0 || id >= boardSize) continue;
    if (Number.isInteger(mark) && mark >= 1 && mark <= boardSize) {
      marks.push([id, mark]);
    }
  }
  return marks;
}

export interface SavedGame {
  puzzle: number;
  slots: Slots;
  history: Slots[];
  marks: [number, number][];
  playing: boolean;
  elapsed: number;
  sound: boolean;
}

// Keep the existing storage format so games saved before the rewrite still load.
function serializeSlots(slots: Slots) {
  return slots.map((tile) => tile && { id: tile.tileIndex, turn: tile.turns });
}

function parseSlots(value: unknown): Slots {
  if (!Array.isArray(value) || value.length !== boardSize * 2) {
    throw new Error("Invalid number of slots");
  }

  const tileIndices = new Set<number>();
  const slots = value.map((tile: unknown) => {
    if (tile === null) return null;

    if (
      typeof tile !== "object" ||
      !("id" in tile) ||
      !("turn" in tile) ||
      typeof tile.id !== "number" ||
      !Number.isInteger(tile.id) ||
      tile.id < 0 ||
      tile.id >= boardSize ||
      tileIndices.has(tile.id) ||
      typeof tile.turn !== "number" ||
      !Number.isSafeInteger(tile.turn)
    ) {
      throw new Error("Invalid tile");
    }

    tileIndices.add(tile.id);
    return { tileIndex: tile.id, turns: tile.turn };
  });

  if (tileIndices.size !== boardSize) throw new Error("Missing tiles");

  return slots;
}

export function saveGame(game: SavedGame): void {
  try {
    const savedGame = {
      ...game,
      slots: serializeSlots(game.slots),
      history: game.history.slice(-savedMoveLimit).map(serializeSlots),
    };

    localStorage.setItem(storageKey, JSON.stringify(savedGame));
  } catch {
    // The game still works if the browser blocks local storage.
  }
}

function readSavedData(): Partial<Record<keyof SavedGame, unknown>> {
  return JSON.parse(localStorage.getItem(storageKey) ?? "{}");
}

// The sound setting carries over from one day's puzzle to the next.
export function loadSoundSetting(): boolean {
  try {
    return readSavedData().sound !== false;
  } catch {
    return true;
  }
}

export function loadGame(puzzleNumber: number): SavedGame | null {
  try {
    const saved = readSavedData();

    if (
      saved.puzzle !== puzzleNumber ||
      !Array.isArray(saved.history) ||
      typeof saved.playing !== "boolean" ||
      typeof saved.sound !== "boolean" ||
      typeof saved.elapsed !== "number" ||
      !Number.isFinite(saved.elapsed) ||
      saved.elapsed < 0
    )
      return null;

    return {
      puzzle: puzzleNumber,
      slots: parseSlots(saved.slots),
      history: saved.history.map(parseSlots),
      marks: parseMarks(saved.marks),
      playing: saved.playing,
      elapsed: saved.elapsed,
      sound: saved.sound,
    };
  } catch {
    return null;
  }
}
