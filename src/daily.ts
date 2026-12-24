import { boardSize, findSolutions, scoreBoard, shapes, sideCount, type Slots, type TileSet } from "./puzzle.ts";

const millisecondsPerDay = 86_400_000;
const firstPuzzleDay = Date.UTC(2026, 11, 23);

export interface DailyPuzzle {
  tileSet: TileSet;
  startingSlots: Slots;
}

// Use the player's calendar date, so each puzzle starts at local midnight.
// Comparing dates in UTC avoids errors on days when the clocks change.
export function puzzleNumberFor(date: Date): number {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

  return Math.round((day - firstPuzzleDay) / millisecondsPerDay) + 1;
}

export function millisecondsUntilNextPuzzle(date: Date): number {
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);

  return midnight.getTime() - date.getTime();
}

// Mulberry32 returns the same sequence for a given seed in every browser.
function createRandom(seed: number): (limit: number) => number {
  let state = seed | 0;

  return (limit) => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;

    return Math.floor((((value ^ (value >>> 14)) >>> 0) / 2 ** 32) * limit);
  };
}

function shuffle<Item>(items: readonly Item[], random: (limit: number) => number): Item[] {
  const shuffled = items.slice();

  for (let lastIndex = shuffled.length - 1; lastIndex > 0; lastIndex--) {
    const randomIndex = random(lastIndex + 1);
    [shuffled[lastIndex], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[lastIndex]];
  }

  return shuffled;
}

// Every player must get the same puzzle on the same day. Any change to the
// order of the random calls changes every past and future puzzle.
export function createDailyPuzzle(puzzleNumber: number): DailyPuzzle {
  const random = createRandom(puzzleNumber);
  let tileSet: TileSet;

  // Preserve the original tiles and saved positions for the two published puzzles.
  // This filter only selects the tile set. Every full edge match wins.
  function solutionCount(tiles: TileSet): number {
    const solutions = findSolutions(tiles);
    if (puzzleNumber > 2) return solutions.length;
    return solutions.filter((board) => {
      const { counts } = scoreBoard(tiles, board);
      return shapes.every((shape) => counts[shape] === 2);
    }).length;
  }

  do {
    const tiles = new Map<string, TileSet[number]>();

    while (tiles.size < boardSize) {
      const faces = shuffle(shapes, random);
      const start = faces.indexOf(shapes[0]);
      const pattern = [...faces.slice(start), ...faces.slice(0, start)].join();

      if (!tiles.has(pattern)) tiles.set(pattern, faces);
    }

    tileSet = [...tiles.values()];
  } while (solutionCount(tileSet) !== sideCount);

  const tray = shuffle(
    tileSet.map((_faces, tileIndex) => ({ tileIndex, turns: random(sideCount) })),
    random,
  );

  return { tileSet, startingSlots: [...Array<null>(boardSize).fill(null), ...tray] };
}
