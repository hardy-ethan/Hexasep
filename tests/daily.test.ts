import assert from "node:assert/strict";
import test from "node:test";

import { createDailyPuzzle, millisecondsUntilNextPuzzle, puzzleNumberFor } from "../src/daily.ts";
import { findSolutions, scoreBoard, shapes } from "../src/puzzle.ts";

test("the puzzle number goes up by one at each local midnight", () => {
  assert.equal(puzzleNumberFor(new Date(2026, 11, 23)), 1);
  assert.equal(puzzleNumberFor(new Date(2026, 11, 23, 23, 59, 59)), 1);
  assert.equal(puzzleNumberFor(new Date(2026, 11, 24)), 2);

  for (let day = 0; day < 800; day++) {
    assert.equal(puzzleNumberFor(new Date(2026, 11, 23 + day, 12)), day + 1);
  }
});

test("the countdown ends at local midnight", () => {
  assert.equal(millisecondsUntilNextPuzzle(new Date(2026, 11, 23, 23, 59)), 60_000);
});

test("each daily puzzle has seven valid tiles, an empty board, and a solution", () => {
  const seen = new Set<string>();

  for (let puzzleNumber = 1; puzzleNumber <= 100; puzzleNumber++) {
    const { tileSet, startingSlots } = createDailyPuzzle(puzzleNumber);

    assert.equal(tileSet.length, 7);
    for (const faces of tileSet) assert.deepEqual([...faces].sort(), [...shapes].sort());

    const solutions = findSolutions(tileSet);
    assert.ok(solutions.length >= 6);
    if (puzzleNumber > 2) assert.equal(solutions.length, 6);
    assert.equal(scoreBoard(tileSet, startingSlots).matches, 0);
    assert.deepEqual(startingSlots.slice(0, 7), Array(7).fill(null));
    assert.deepEqual(
      startingSlots
        .slice(7)
        .map((tile) => tile?.tileIndex)
        .sort(),
      [0, 1, 2, 3, 4, 5, 6],
    );
    seen.add(JSON.stringify(tileSet));
  }

  assert.equal(seen.size, 100);
});

// If this fails, players on the old and new versions get different puzzles.
test("a puzzle number always produces the same puzzle", () => {
  const { tileSet, startingSlots } = createDailyPuzzle(1);

  assert.equal(
    tileSet.map((faces) => faces.map((shape) => shapes.indexOf(shape)).join("")).join(" "),
    "035421 324510 132405 352140 531402 215340 105324",
  );
  assert.equal(
    startingSlots
      .slice(7)
      .map((tile) => `${tile?.tileIndex}${tile?.turns}`)
      .join(" "),
    "35 44 65 15 01 54 24",
  );
});

test("puzzle 2 accepts both arrangements with all 12 edges matched", () => {
  const { tileSet } = createDailyPuzzle(2);
  const turns = [0, 1, 0, 3, 3, 5, 4];
  const board = [3, 4, 5, 1, 2, 0, 6].map((tileIndex, i) => ({ tileIndex, turns: turns[i] }));
  const score = scoreBoard(tileSet, board);

  assert.equal(score.matches, 12);
  assert.equal(score.counts.star, 3);
  assert.equal(score.counts.circle, 1);
  assert.equal(score.solved, true);
  assert.equal(findSolutions(tileSet).length, 12);

  [board[2], board[3]] = [board[3], board[2]];
  assert.equal(scoreBoard(tileSet, board).solved, true);
});
