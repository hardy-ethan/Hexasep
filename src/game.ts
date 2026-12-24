import { playChime } from "./audio.ts";
import {
  dropTargets,
  locationName,
  measurePositions,
  positionElement,
  renderBoard,
  renderPairCounts,
  requireElement,
  table,
  tileButtons,
  tray,
} from "./board.ts";
import { millisecondsUntilNextPuzzle, puzzleNumberFor } from "./daily.ts";
import { boardSize, scoreBoard, type Slots } from "./puzzle.ts";
import { shareResult } from "./share.ts";
import { planSolution } from "./solve.ts";
import { loadGame, loadSoundSetting, saveGame } from "./storage.ts";
import { puzzleNumber, startingSlots, tileSet } from "./today.ts";

const timer = requireElement("#timer");
const undoButton = requireElement<HTMLButtonElement>("#undoMove");
const startOverButton = requireElement<HTMLButtonElement>("#startOver");
const countdown = requireElement("#countdown");
const nextPuzzleButton = requireElement<HTMLButtonElement>("#nextPuzzle");
const shareButton = requireElement<HTMLButtonElement>("#share");
const soundButton = requireElement<HTMLButtonElement>("#audio");
const instructions = requireElement<HTMLDialogElement>("#info");
const resetDialog = requireElement<HTMLDialogElement>("#resetGame");

const marker = requireElement<HTMLDialogElement>("#marker");
const dialogs = [instructions, resetDialog, marker];
const clearMark = requireElement<HTMLButtonElement>("#clearMark");

const savedGame = loadGame(puzzleNumber);
const marks = new Map(savedGame?.marks);
let slots = savedGame?.slots ?? startingSlots;
let moveHistory = savedGame?.history ?? [];
let hasStarted = savedGame?.playing ?? false;
let elapsedMilliseconds = savedGame?.elapsed ?? 0;
let soundEnabled = loadSoundSetting();
let score = scoreBoard(tileSet, slots);
let positions = measurePositions();
let timerStartedAt: number | null = null;
let isAutoSolving = false;

// Timing and persistence

function elapsedTime(): number {
  if (timerStartedAt === null) return elapsedMilliseconds;
  return elapsedMilliseconds + (performance.now() - timerStartedAt);
}

function updateClock(): void {
  const totalSeconds = Math.floor(elapsedTime() / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  timer.textContent = [minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
}

function updateCountdown(): void {
  const now = new Date();
  const newPuzzleReady = puzzleNumberFor(now) !== puzzleNumber;

  // Leave a started or solved puzzle on screen when midnight passes.
  if (newPuzzleReady && !hasStarted && !selection && !document.querySelector("dialog[open]")) {
    location.reload();
    return;
  }

  const totalMinutes = Math.ceil(millisecondsUntilNextPuzzle(now) / 60_000);
  const hours = Math.floor(totalMinutes / 60);

  countdown.textContent = `Next puzzle in ${hours ? `${hours}h ` : ""}${totalMinutes % 60}m`;
  countdown.hidden = newPuzzleReady;
  nextPuzzleButton.hidden = !newPuzzleReady;
}

function pauseTimer(): void {
  elapsedMilliseconds = elapsedTime();
  timerStartedAt = null;
  updateClock();
}

function resumeTimer(): void {
  if (!hasStarted || timerStartedAt !== null || score.solved) return;
  if (document.hidden || document.querySelector("dialog[open]")) return;

  timerStartedAt = performance.now();
}

function saveProgress(): void {
  saveGame({
    puzzle: puzzleNumber,
    slots,
    history: moveHistory,
    marks: [...marks],
    playing: hasStarted,
    elapsed: elapsedTime(),
    sound: soundEnabled,
  });
}

function announce(message: string): void {
  requireElement("#announce").textContent = message;
}

function renderGame(): void {
  renderBoard(slots, positions, score, marks);

  const pairCounts = renderPairCounts(score);
  requireElement("#matched").textContent = String(score.matches);
  requireElement("#counts").innerHTML = pairCounts;
  requireElement("#victory").hidden = !score.solved;
  requireElement("#finishedActions").hidden = !score.solved;
  undoButton.disabled = !moveHistory.length || score.solved || isAutoSolving;

  if (score.solved) {
    requireElement("#finish").textContent = timer.textContent;
    requireElement("#pairs").innerHTML = pairCounts;
  }
}

// Moves and undo

function commitMove(nextSlots: Slots, action: "rotate" | "drop"): void {
  if (score.solved || selection || isAutoSolving) return;

  const previousMatches = score.matches;

  moveHistory.push(slots);
  slots = nextSlots;
  score = scoreBoard(tileSet, slots);
  hasStarted = true;

  if (score.solved) pauseTimer();
  else resumeTimer();

  renderGame();
  saveProgress();
  announce(`${score.matches} of 12 pairs matched`);

  if (soundEnabled) {
    const moveSound = score.matches > previousMatches ? "match" : action;
    playChime(score.solved ? "win" : moveSound);
  }

  if (score.solved) shareButton.focus({ preventScroll: true });
}

function rotateTile(slotIndex: number, turns: number): void {
  const tile = slots[slotIndex];
  if (!tile) return;

  const nextSlots = slots.slice();
  nextSlots[slotIndex] = { ...tile, turns: tile.turns + turns };

  commitMove(nextSlots, "rotate");
}

function moveTile(source: number, destination: number): void {
  if (destination === source || destination < 0) return renderGame();

  const nextSlots = slots.slice();
  [nextSlots[source], nextSlots[destination]] = [nextSlots[destination], nextSlots[source]];

  commitMove(nextSlots, "drop");
}

function undoMove(): void {
  if (score.solved || selection || isAutoSolving) return;

  const previousSlots = moveHistory.pop();
  if (!previousSlots) return;

  slots = previousSlots;
  score = scoreBoard(tileSet, slots);
  renderGame();
  saveProgress();

  announce(`Move undone. ${score.matches} of 12 pairs matched`);
  if (soundEnabled) playChime("drop");
}

function resetGame(): void {
  cancelSelection();
  slots = startingSlots;
  score = scoreBoard(tileSet, slots);
  moveHistory = [];
  marks.clear();

  renderGame();
  saveProgress();
  announce("All tiles returned to the tray");
}

// Shared selection state

interface Selection {
  source: number;
  destination: number;
  button: HTMLButtonElement;
}

interface PointerSelection extends Selection {
  pointerIdentifier: number;
  startLeft: number;
  startTop: number;
  moved: boolean;
  holdTimer: number;
}

let selection: Selection | PointerSelection | null = null;

function findTileSlot(tileIndex: number): number {
  return slots.findIndex((tile) => tile?.tileIndex === tileIndex);
}

function findEmptyTraySlot(): number {
  return slots.findIndex((tile, slotIndex) => slotIndex >= boardSize && !tile);
}

function highlightDestination(destination: number): void {
  dropTargets.forEach((target, slotIndex) => {
    const active = slotIndex === destination;

    target.classList.toggle("active", active);
    target.hidden = slotIndex >= boardSize && !active && slots[slotIndex] !== null;
  });
}

function releaseSelection(): void {
  if (selection && "pointerIdentifier" in selection) clearTimeout(selection.holdTimer);
  highlightDestination(-1);
  selection?.button.classList.remove("dragging", "moving");
  selection = null;
}

function cancelSelection(): void {
  if (!selection) return;

  releaseSelection();
  renderGame();
}

function setMark(tileIndex: number, mark: number | null): void {
  if (score.solved || selection || isAutoSolving) return;
  if (mark === null) marks.delete(tileIndex);
  else marks.set(tileIndex, mark);

  renderGame();
  saveProgress();
  const status = mark === null ? "unmarked" : `marked ${mark}`;
  announce(`Tile ${tileIndex + 1} ${status}`);
}

function chooseMark(tileIndex: number): void {
  const current = marks.get(tileIndex);
  const used = new Set(marks.values());

  function choose(mark: number | null): void {
    marker.close();
    setMark(tileIndex, mark);
  }

  marker.querySelectorAll<HTMLButtonElement>("#markOptions button[value]").forEach((button) => {
    const mark = Number(button.value);
    const inUse = used.has(mark);
    button.classList.toggle("in-use", inUse);
    button.setAttribute("aria-label", inUse ? `${mark}, in use` : button.value);
    button.setAttribute("aria-pressed", String(mark === current));
    button.onclick = () => choose(mark);
  });
  clearMark.disabled = current === undefined;
  clearMark.onclick = () => choose(null);
  showDialog(marker);
}

// Pointer input

function beginPointerSelection(event: PointerEvent, tileIndex: number): void {
  if (score.solved || selection || isAutoSolving) return;
  if (event.button !== 0) return;
  if (event.ctrlKey) return chooseMark(tileIndex);

  const source = findTileSlot(tileIndex);
  const button = tileButtons[tileIndex];

  selection = {
    source,
    destination: source,
    button,
    pointerIdentifier: event.pointerId,
    startLeft: event.clientX,
    startTop: event.clientY,
    moved: false,
    holdTimer: window.setTimeout(() => {
      // Consume the press so lifting the pointer cannot also rotate the tile.
      releaseSelection();
      chooseMark(tileIndex);
    }, 400),
  };

  button.setPointerCapture(event.pointerId);
}

function containsPointer(bounds: DOMRect, event: MouseEvent): boolean {
  return (
    event.clientX >= bounds.left &&
    event.clientX <= bounds.right &&
    event.clientY >= bounds.top &&
    event.clientY <= bounds.bottom
  );
}

function closestSlot(pointerLeft: number, pointerTop: number): number {
  let destination = -1;
  let shortestDistance = Infinity;

  positions.forEach((position, slotIndex) => {
    const distance = Math.hypot(position.centerLeft - pointerLeft, position.centerTop - pointerTop);

    if (distance < position.width * 0.64 && distance < shortestDistance) {
      shortestDistance = distance;
      destination = slotIndex;
    }
  });

  return destination;
}

function trackPointer(event: PointerEvent): void {
  if (
    !selection ||
    !("pointerIdentifier" in selection) ||
    selection.pointerIdentifier !== event.pointerId
  )
    return;

  const movement = Math.hypot(
    event.clientX - selection.startLeft,
    event.clientY - selection.startTop,
  );
  if (!selection.moved) {
    const dragThreshold = event.pointerType === "touch" ? 9 : 5;
    if (movement < dragThreshold) return;
    clearTimeout(selection.holdTimer);
  }

  selection.moved = true;
  selection.button.classList.add("dragging", "moving");

  const bounds = table.getBoundingClientRect();
  const centerLeft = event.clientX - bounds.left;
  const centerTop = event.clientY - bounds.top;
  let destination = closestSlot(centerLeft, centerTop);

  if (
    destination < 0 &&
    selection.source < boardSize &&
    containsPointer(tray.getBoundingClientRect(), event)
  ) {
    destination = findEmptyTraySlot();
  }

  selection.destination = destination;
  highlightDestination(destination);

  const width = positions[destination < 0 ? selection.source : destination].width;
  positionElement(selection.button, { centerLeft, centerTop, width });
}

function finishPointerSelection(event: PointerEvent): void {
  if (
    !selection ||
    !("pointerIdentifier" in selection) ||
    selection.pointerIdentifier !== event.pointerId
  )
    return;

  trackPointer(event);
  const { source, destination, moved } = selection;
  releaseSelection();

  if (moved) moveTile(source, destination);
  else rotateTile(source, event.shiftKey ? -1 : 1);
}

// Keyboard input

const arrowDirections = new Map([
  ["ArrowLeft", [-1, 0]],
  ["ArrowRight", [1, 0]],
  ["ArrowUp", [0, -1]],
  ["ArrowDown", [0, 1]],
]);

function adjacentSlot(currentSlot: number, horizontal: number, vertical: number): number {
  const origin = positions[currentSlot];
  let destination = currentSlot;
  let shortestDistance = Infinity;

  positions.forEach((position, slotIndex) => {
    const horizontalOffset = position.centerLeft - origin.centerLeft;
    const verticalOffset = position.centerTop - origin.centerTop;
    const forward = horizontalOffset * horizontal + verticalOffset * vertical;
    const sideways = Math.abs(horizontalOffset * vertical - verticalOffset * horizontal);

    // Allow diagonal neighbors on the staggered rows, but prefer straighter moves.
    const distance = forward + sideways * 1.6;
    if (forward > 1 && sideways <= forward * 1.2 && distance < shortestDistance) {
      shortestDistance = distance;
      destination = slotIndex;
    }
  });

  return destination;
}

function handleTileKey(event: KeyboardEvent, tileIndex: number): void {
  if (score.solved || isAutoSolving || (selection && "pointerIdentifier" in selection)) return;
  if (event.key === "Tab") return cancelSelection();

  const source = findTileSlot(tileIndex);
  const direction = arrowDirections.get(event.key);

  const shortcut = event.metaKey || event.ctrlKey || event.altKey;
  if (!selection && !shortcut && /^[0-7]$/.test(event.key)) {
    event.preventDefault();
    if (!event.repeat) setMark(tileIndex, Number(event.key) || null);
    return;
  }
  if (!selection && !shortcut && event.key.toLowerCase() === "m") {
    event.preventDefault();
    if (!event.repeat) chooseMark(tileIndex);
    return;
  }

  if (event.key === "Enter" && !selection) {
    event.preventDefault();
    return rotateTile(source, event.shiftKey ? -1 : 1);
  }

  if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    if (event.repeat) return;

    if (selection) {
      const { source, destination } = selection;
      releaseSelection();
      moveTile(source, destination);
    } else {
      selection = { source, destination: source, button: tileButtons[tileIndex] };
      highlightDestination(source);
      announce("Tile picked up. Use the arrow keys to choose a position.");
    }
  } else if (selection && direction) {
    event.preventDefault();

    const [horizontal, vertical] = direction;
    const destination = adjacentSlot(selection.destination, horizontal, vertical);

    selection.destination = destination;
    highlightDestination(destination);
    announce(locationName(destination) + (slots[destination] ? ", occupied" : ""));
  } else if (!selection && ["Backspace", "Delete"].includes(event.key) && source < boardSize) {
    event.preventDefault();
    moveTile(source, findEmptyTraySlot());
  }
}

// Sharing results

let shareLabelTimeout: number | undefined;

function showShareStatus(message: string): void {
  const label = requireElement("#shareLabel");

  label.textContent = message;
  announce(message);
  window.clearTimeout(shareLabelTimeout);
  shareLabelTimeout = window.setTimeout(() => (label.textContent = "Share"), 2000);
}

async function shareFinishedGame(): Promise<void> {
  const outcome = await shareResult(puzzleNumber, timer.textContent ?? "");

  if (outcome === "copied") showShareStatus("Copied!");
  else if (outcome === "failed") showShareStatus("Copy failed");
}

// Controls and dialogs

function updateSoundButton(): void {
  soundButton.title = soundEnabled ? "Mute sound" : "Unmute sound";
  soundButton.setAttribute("aria-label", soundButton.title);
  requireElement<SVGUseElement>("#audio use").setAttribute(
    "href",
    soundEnabled ? "#sound" : "#mute",
  );
}

function showDialog(dialog: HTMLDialogElement): void {
  cancelSelection();
  pauseTimer();
  dialog.showModal();
}

requireElement("#help").onclick = () => showDialog(instructions);
undoButton.onclick = undoMove;
nextPuzzleButton.onclick = () => location.reload();
shareButton.onclick = shareFinishedGame;

soundButton.onclick = () => {
  soundEnabled = !soundEnabled;
  updateSoundButton();
  saveProgress();
  if (soundEnabled) playChime("rotate");
};

startOverButton.onclick = () => {
  if ((hasStarted || marks.size) && !score.solved) showDialog(resetDialog);
  else resetGame();
};

requireElement("#confirm").onclick = () => {
  resetDialog.close();
  resetGame();
};

for (const dialog of dialogs) {
  dialog.addEventListener("close", resumeTimer);

  dialog.querySelectorAll<HTMLButtonElement>(".close, .dismiss").forEach((button) => {
    button.onclick = () => dialog.close();
  });

  dialog.addEventListener("click", (event) => {
    if (!containsPointer(dialog.getBoundingClientRect(), event)) dialog.close();
  });
}

// Automatic solve, available only from the browser console as solve()

const autoSolveStepDelay = 450;

function playAutoSolveStep(steps: Slots[]): void {
  const [nextSlots, ...remainingSteps] = steps;
  const previousSlots = slots;
  const previousMatches = score.matches;

  moveHistory.push(slots);
  slots = nextSlots;
  score = scoreBoard(tileSet, slots);
  if (score.solved) pauseTimer();

  // Raise the tile that is moving into place above the others.
  slots.forEach((tile, slotIndex) => {
    if (!tile) return;
    const isMoving = slotIndex < boardSize && tile !== previousSlots[slotIndex];
    tileButtons[tile.tileIndex].classList.toggle("moving", isMoving);
  });
  renderGame();
  saveProgress();

  if (soundEnabled) {
    const moveSound = score.matches > previousMatches ? "match" : "drop";
    playChime(score.solved ? "win" : moveSound);
  }

  window.setTimeout(() => {
    if (remainingSteps.length) return playAutoSolveStep(remainingSteps);

    tileButtons.forEach((button) => button.classList.remove("moving"));
    isAutoSolving = false;
    startOverButton.disabled = false;
  }, autoSolveStepDelay);
}

function autoSolve(): string {
  if (isAutoSolving) return "Already solving.";
  if (score.solved) return "This puzzle is already solved.";

  cancelSelection();
  for (const dialog of dialogs) dialog.close();
  isAutoSolving = true;
  startOverButton.disabled = true;
  hasStarted = true;
  resumeTimer();

  playAutoSolveStep(planSolution(tileSet, slots));
  return "Solving.";
}

Object.assign(window, { solve: autoSolve });

// Input and page lifecycle

tileButtons.forEach((button, tileIndex) => {
  button.addEventListener("pointerdown", (event) => beginPointerSelection(event, tileIndex));
  // Suppress a synthetic tap if the picker opened under the finger.
  button.addEventListener("touchend", (event) => {
    if (marker.open && event.cancelable) event.preventDefault();
  }, { passive: false });
  // Opening the dialog on right-button down would redirect contextmenu to it.
  button.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    if (!score.solved && !selection && !isAutoSolving && !marker.open) chooseMark(tileIndex);
  });
  button.addEventListener("keydown", (event) => handleTileKey(event, tileIndex));

  button.addEventListener("click", (event) => {
    if (event.detail === 0 && !selection) rotateTile(findTileSlot(tileIndex), 1);
  });
});

// A touch hold or Control-click can open the picker before the native menu fires.
marker.addEventListener("contextmenu", (event) => event.preventDefault());

window.addEventListener("pointermove", trackPointer);
window.addEventListener("pointerup", finishPointerSelection);
window.addEventListener("pointercancel", cancelSelection);
window.addEventListener("blur", cancelSelection);
window.addEventListener("pagehide", saveProgress);

window.addEventListener("keydown", (event) => {
  if (document.querySelector("dialog[open]")) return;
  if (event.key === "Escape") cancelSelection();

  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
    event.preventDefault();
    undoMove();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    cancelSelection();
    pauseTimer();
    saveProgress();
  } else {
    resumeTimer();
  }
});

window.addEventListener("resize", () => {
  cancelSelection();
  positions = measurePositions();
  renderGame();
});

// Initial display

if (matchMedia("(pointer: coarse)").matches) {
  requireElement("#tap").textContent = "Tap to rotate";
  requireElement("#markHint").textContent = "Hold to mark";
}

document.querySelectorAll(".puzzle-number").forEach((element) => {
  element.textContent = String(puzzleNumber);
});
table.classList.add("instant");
updateSoundButton();
updateClock();
updateCountdown();
renderGame();
resumeTimer();

requestAnimationFrame(() => requestAnimationFrame(() => table.classList.remove("instant")));
setInterval(() => {
  updateClock();
  updateCountdown();
}, 500);
