// Read edges clockwise, starting at the right. The first tile is the center
// of a solved board. The remaining tiles run clockwise from the right.
export const tileFaces = [
  ["square", "star", "circle", "cross", "heart", "triangle"],
  ["triangle", "star", "cross", "square", "heart", "circle"],
  ["square", "circle", "heart", "triangle", "star", "cross"],
  ["triangle", "heart", "square", "cross", "star", "circle"],
  ["cross", "star", "circle", "heart", "triangle", "square"],
  ["circle", "heart", "square", "star", "cross", "triangle"],
  ["cross", "heart", "triangle", "circle", "square", "star"],
] as const;

export type Shape = (typeof tileFaces)[number][number];
export const shapes = tileFaces[0];
export const sideCount = shapes.length;
export const boardSize = tileFaces.length;

export interface Tile {
  readonly tileIndex: number;
  readonly turns: number;
}

export type Slots = (Tile | null)[];

interface SharedEdge {
  firstSlot: number;
  direction: number;
  secondSlot: number;
}

export interface Score {
  matches: number;
  counts: Record<Shape, number>;
  contacts: (SharedEdge & { matches: boolean })[];
  solved: boolean;
}

const sharedEdges: SharedEdge[] = [];

for (let direction = 0; direction < sideCount; direction++) {
  const outerSlot = direction + 1;
  const nextOuterSlot = ((direction + 1) % sideCount) + 1;

  sharedEdges.push(
    { firstSlot: 0, direction, secondSlot: outerSlot },
    { firstSlot: outerSlot, direction: (direction + 2) % sideCount, secondSlot: nextOuterSlot },
  );
}

function wrapDirection(direction: number): number {
  return ((direction % sideCount) + sideCount) % sideCount;
}

export function shapeAtEdge(tile: Tile, direction: number): Shape {
  return tileFaces[tile.tileIndex][wrapDirection(direction - tile.turns)];
}

export function scoreBoard(slots: Slots): Score {
  const counts: Record<Shape, number> = {
    square: 0,
    star: 0,
    circle: 0,
    cross: 0,
    heart: 0,
    triangle: 0,
  };
  const contacts: Score["contacts"] = [];
  let matches = 0;

  for (const edge of sharedEdges) {
    const firstTile = slots[edge.firstSlot];
    const secondTile = slots[edge.secondSlot];

    if (!firstTile || !secondTile) continue;

    const firstShape = shapeAtEdge(firstTile, edge.direction);
    const secondShape = shapeAtEdge(secondTile, edge.direction + sideCount / 2);
    const isMatch = firstShape === secondShape;

    if (isMatch) {
      counts[firstShape]++;
      matches++;
    }

    contacts.push({ ...edge, matches: isMatch });
  }

  const solved = matches === sharedEdges.length && shapes.every((shape) => counts[shape] === 2);

  return { matches, counts, contacts, solved };
}

export function createShuffledSlots(): Slots {
  const tray = tileFaces.map((_faces, tileIndex) => ({
    tileIndex,
    turns: Math.floor(Math.random() * sideCount),
  }));

  for (let lastIndex = tray.length - 1; lastIndex > 0; lastIndex--) {
    const randomIndex = Math.floor(Math.random() * (lastIndex + 1));
    [tray[lastIndex], tray[randomIndex]] = [tray[randomIndex], tray[lastIndex]];
  }

  return [...Array<null>(boardSize).fill(null), ...tray];
}

// Fix the center orientation during search. Each outer tile has just one
// orientation that can match its neighbor in the center.
export function findSolutions(): Tile[][] {
  const solutions: Tile[][] = [];
  const placedTiles: Tile[] = [];

  function placeNextTile(): void {
    const slotIndex = placedTiles.length;

    if (slotIndex === boardSize) {
      if (!scoreBoard(placedTiles).solved) return;

      for (let rotation = 0; rotation < sideCount; rotation++) {
        solutions.push(
          placedTiles.map((_tile, destination) => {
            const source = destination === 0 ? 0 : 1 + wrapDirection(destination - 1 - rotation);
            const tile = placedTiles[source];

            return { tileIndex: tile.tileIndex, turns: wrapDirection(tile.turns + rotation) };
          }),
        );
      }

      return;
    }

    for (const [tileIndex, faces] of tileFaces.entries()) {
      if (placedTiles.some((tile) => tile.tileIndex === tileIndex)) continue;

      let turns = 0;

      if (slotIndex > 0) {
        const direction = slotIndex - 1;
        const requiredShape = shapeAtEdge(placedTiles[0], direction);
        turns = wrapDirection(direction + sideCount / 2 - faces.indexOf(requiredShape));
      }

      placedTiles.push({ tileIndex, turns });

      if (scoreBoard(placedTiles).contacts.every((contact) => contact.matches)) {
        placeNextTile();
      }

      placedTiles.pop();
    }
  }

  placeNextTile();
  return solutions;
}
