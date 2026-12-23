import { createDailyPuzzle, puzzleNumberFor } from "./daily.ts";

// The page keeps one puzzle until it reloads, even if midnight passes.
export const puzzleNumber = puzzleNumberFor(new Date());
export const { tileSet, startingSlots } = createDailyPuzzle(puzzleNumber);
