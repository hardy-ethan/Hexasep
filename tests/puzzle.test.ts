import assert from "node:assert/strict";
import test from "node:test";

import {
  createShuffledSlots,
  findSolutions,
  scoreBoard,
  shapeAtEdge,
  shapes,
  tileFaces,
  type Slots,
} from "../src/puzzle.ts";

const solvedArrangement = tileFaces.map((_faces, tileIndex) => ({ tileIndex, turns: 0 }));

test("each wooden tile has one of every shape", () => {
  assert.equal(tileFaces.length, 7);

  for (const faces of tileFaces) {
    assert.deepEqual([...faces].sort(), [...shapes].sort());
  }
});

test("a new puzzle has an empty board and all seven tiles in the tray", () => {
  const slots = createShuffledSlots();

  assert.deepEqual(slots.slice(0, 7), Array(7).fill(null));
  assert.deepEqual(
    slots
      .slice(7)
      .map((tile) => tile?.tileIndex)
      .sort(),
    [0, 1, 2, 3, 4, 5, 6],
  );
  assert.equal(scoreBoard(slots).matches, 0);
});

test("the solved arrangement has exactly two matches per shape", () => {
  const score = scoreBoard(solvedArrangement);

  assert.equal(score.solved, true);
  assert.equal(score.matches, 12);
  assert.deepEqual(score.counts, {
    square: 2,
    star: 2,
    circle: 2,
    cross: 2,
    heart: 2,
    triangle: 2,
  });
});

test("one clockwise turn moves the right edge to the lower right across multiple revolutions", () => {
  for (const turns of [-11, -5, 1, 7, 13]) {
    assert.equal(shapeAtEdge({ tileIndex: 0, turns }, 1), "square");
  }
});

test("empty spaces and mismatches never count as completed pairs", () => {
  const board: Slots = solvedArrangement.slice();

  board[0] = null;
  assert.equal(scoreBoard(board).matches, 6);
  assert.equal(scoreBoard(board).solved, false);

  board[0] = { tileIndex: 0, turns: 1 };
  assert.equal(scoreBoard(board).matches, 6);
  assert.equal(scoreBoard(board).contacts.length, 12);
  assert.equal(scoreBoard(board).solved, false);

  board[0] = solvedArrangement[0];
  board[4] = { tileIndex: 4, turns: -1 };
  assert.equal(scoreBoard(board).matches, 9);
});

test("the solver finds exactly the six whole-board rotations", () => {
  const solutions = findSolutions();

  assert.equal(solutions.length, 6);
  assert.deepEqual(solutions.map((board) => board[0].turns).sort(), [0, 1, 2, 3, 4, 5]);

  for (const board of solutions) {
    assert.equal(board[0].tileIndex, 0);
    assert.equal(scoreBoard(board).solved, true);
    assert.equal(new Set(board.map((tile) => tile.tileIndex)).size, 7);
  }
});
