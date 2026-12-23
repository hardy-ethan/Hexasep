import assert from "node:assert/strict";
import test from "node:test";

import { createDailyPuzzle } from "../src/daily.ts";
import { findSolutions, scoreBoard, type Slots } from "../src/puzzle.ts";
import { planSolution } from "../src/solve.ts";

test("an automatic solve moves one tile at a time and ends with a solved board", () => {
  for (let puzzleNumber = 1; puzzleNumber <= 30; puzzleNumber++) {
    const { tileSet, startingSlots } = createDailyPuzzle(puzzleNumber);
    const steps = planSolution(tileSet, startingSlots);

    assert.equal(steps.length, 7);
    assert.equal(scoreBoard(tileSet, steps[6]).solved, true);

    for (const slots of steps) {
      assert.equal(new Set(slots.filter(Boolean).map((tile) => tile?.tileIndex)).size, 7);
    }
  }
});

test("an automatic solve keeps tiles that are already in place", () => {
  const { tileSet } = createDailyPuzzle(1);

  for (const solution of findSolutions(tileSet)) {
    const slots: Slots = [...solution, ...Array<null>(7).fill(null)];
    assert.equal(planSolution(tileSet, slots).length, 0);

    [slots[2], slots[5]] = [slots[5], slots[2]];
    slots[0] = { ...solution[0], turns: solution[0].turns - 13 };
    const steps = planSolution(tileSet, slots);

    // One move turns the center tile. One swap fixes both outer tiles.
    assert.equal(steps.length, 2);
    assert.equal(scoreBoard(tileSet, steps[1]).solved, true);
  }
});
