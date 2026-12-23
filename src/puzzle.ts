export const shapes = ["square", "star", "circle", "cross", "heart", "triangle"] as const;
export type Shape = (typeof shapes)[number];
export const sideCount = shapes.length;
export const boardSize = 7;

// Each tile lists its shapes clockwise, starting at the right edge.
export type TileSet = readonly (readonly Shape[])[];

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

export function shapeAtEdge(tileSet: TileSet, tile: Tile, direction: number): Shape {
  return tileSet[tile.tileIndex][wrapDirection(direction - tile.turns)];
}

export function scoreBoard(tileSet: TileSet, slots: Slots): Score {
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

    const firstShape = shapeAtEdge(tileSet, firstTile, edge.direction);
    const secondShape = shapeAtEdge(tileSet, secondTile, edge.direction + sideCount / 2);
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

// Fix the center orientation during search. Each outer tile has just one
// orientation that can match its neighbor in the center.
export function findSolutions(tileSet: TileSet): Tile[][] {
  const solutions: Tile[][] = [];
  const placedTiles: Tile[] = [];

  function placeNextTile(): void {
    const slotIndex = placedTiles.length;

    if (slotIndex === boardSize) {
      if (!scoreBoard(tileSet, placedTiles).solved) return;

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

    for (const [tileIndex, faces] of tileSet.entries()) {
      if (placedTiles.some((tile) => tile.tileIndex === tileIndex)) continue;

      let turns = 0;

      if (slotIndex > 0) {
        const direction = slotIndex - 1;
        const requiredShape = shapeAtEdge(tileSet, placedTiles[0], direction);
        turns = wrapDirection(direction + sideCount / 2 - faces.indexOf(requiredShape));
      }

      const tile = { tileIndex, turns };

      // The first outer tile has no outer neighbor yet. The final score check
      // covers the edge between the first and last outer tiles.
      if (
        slotIndex > 1 &&
        shapeAtEdge(tileSet, placedTiles[slotIndex - 1], slotIndex) !==
          shapeAtEdge(tileSet, tile, slotIndex + sideCount / 2)
      )
        continue;

      placedTiles.push(tile);
      placeNextTile();
      placedTiles.pop();
    }
  }

  placeNextTile();
  return solutions;
}
