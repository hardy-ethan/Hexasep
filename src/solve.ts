import { boardSize, findSolutions, sideCount, type Slots, type TileSet } from "./puzzle.ts";

// List the board after each move of an automatic solve. Each move puts one tile
// in its final place. Start from the rotation that needs the fewest moves.
export function planSolution(tileSet: TileSet, startingSlots: Slots): Slots[] {
  const plans = findSolutions(tileSet).map((solution) => {
    const steps: Slots[] = [];
    let slots = startingSlots;

    for (let destination = 0; destination < boardSize; destination++) {
      const { tileIndex, turns } = solution[destination];
      const source = slots.findIndex((tile) => tile?.tileIndex === tileIndex);
      const tile = slots[source];
      if (!tile) throw new Error("Missing tile");

      // Always turn clockwise, by less than one full revolution.
      const extraTurns = (((turns - tile.turns) % sideCount) + sideCount) % sideCount;
      if (source === destination && extraTurns === 0) continue;

      const nextSlots = slots.slice();
      nextSlots[source] = slots[destination];
      nextSlots[destination] = { tileIndex, turns: tile.turns + extraTurns };
      steps.push(nextSlots);
      slots = nextSlots;
    }

    return steps;
  });

  return plans.reduce((shortest, plan) => (plan.length < shortest.length ? plan : shortest));
}
