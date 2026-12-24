import {
  boardSize,
  shapeAtEdge,
  shapes,
  type Score,
  type Shape,
  type Slots,
} from "./puzzle.ts";
import { tileSet } from "./today.ts";

const symbolArtwork: Record<Shape, [color: string, path: string]> = {
  square: ["#405193", "M-15-15H15V15H-15Z"],
  star: ["#d78715", "M0-20 5.9-6.9 20-6.3 9 3.2 12.3 17 -0 9.8 -12.3 17 -9 3.2 -20-6.3 -5.9-6.9Z"],
  circle: ["#267c87", "M-16 0a16 16 0 1 0 32 0 16 16 0 1 0-32 0"],
  cross: ["#814572", "M-5.6-17H5.6V-5.6H17V5.6H5.6V17H-5.6V5.6H-17V-5.6H-5.6Z"],
  heart: ["#c54535", "M0 17C-4 12-18 4-18-5A9.8 9.8 0 0 1 0-11A9.8 9.8 0 0 1 18-5C18 4 4 12 0 17Z"],
  triangle: ["#317050", "M0-18 18 13H-18Z"],
};

const tileOutline =
  "M-3-101.84Q0-103.57 3-101.84L86-53.92Q89-52.2 89-48.73V48.73Q89 52.2 86 53.92L3 101.84Q0 103.57-3 101.84L-86 53.92Q-89 52.2-89 48.73V-48.73Q-89-52.2-86-53.92Z";

const boardLocations = [
  "center",
  "right",
  "lower right",
  "lower left",
  "left",
  "upper left",
  "upper right",
];
const compactLayout = matchMedia("(max-width: 620px), (max-aspect-ratio: 10/11)");

export function requireElement<ElementType extends Element = HTMLElement>(
  selector: string,
): ElementType {
  const element = document.querySelector<ElementType>(selector);

  if (!element) throw new Error(`Missing element ${selector}`);

  return element;
}

export const table = requireElement("#table");
export const tray = requireElement("#rack");

const board = requireElement("#board");
const tileContainer = requireElement("#pieces");

export function locationName(slotIndex: number): string {
  return boardLocations[slotIndex] ?? `tray position ${slotIndex - boardSize + 1}`;
}

function drawEngraving(shape: Shape, direction: number): string {
  const [color, path] = symbolArtwork[shape];
  const rotation = shape === "heart" ? -90 : 90;

  return `<g transform="rotate(${direction * 60}) translate(62.5 0) rotate(${rotation})" stroke-linejoin="round">
    <path d="${path}" stroke="#fff2ca" stroke-width="3" fill="none" opacity=".85" transform="translate(0 1)"/>
    <path d="${path}" stroke="#542809" fill="#542809" stroke-width="2.6"/>
    <path d="${path}" stroke="${color}" fill="${color}" stroke-width="1" opacity=".94"/>
    <path d="${path}" fill="url(#sheen)"/>
  </g>`;
}

export const dropTargets = Array.from({ length: boardSize * 2 }, (_value, slotIndex) => {
  const target = document.createElement("div");

  target.className = slotIndex < boardSize ? "target" : "placeholder";
  table.append(target);

  return target;
});

declare const TILE_URLS: Record<number, string>;

export const tileButtons = tileSet.map((faces, tileIndex) => {
  const artwork = typeof TILE_URLS === "undefined" ? `assets/tile${tileIndex}.jpg` : TILE_URLS[tileIndex];
  const button = document.createElement("button");

  button.className = "tile";
  button.setAttribute("aria-keyshortcuts", "M 1 2 3 4 5 6 7 0");
  button.innerHTML = `<svg class="face" viewBox="-89 -103 178 206" aria-hidden="true">
      <defs><clipPath id="clip${tileIndex}"><path d="${tileOutline}"/></clipPath></defs>
      <path class="base" d="${tileOutline}" fill="#985325" stroke="#733a19" stroke-width="1.3"/>
      <g class="rotor">
        <image href="${artwork}" x="-89" y="-103" width="178" height="206" clip-path="url(#clip${tileIndex})"/>
        ${faces.map(drawEngraving).join("")}
      </g>
      <g class="mark">
        <circle r="31" fill="#204e42" stroke="#fff4d4" stroke-width="3"/>
        <text y="17" text-anchor="middle" font-size="49" font-weight="700" fill="#fff4d4"></text>
      </g>
      <path class="touch" d="${tileOutline}" fill="transparent"/>
    </svg>`;
  tileContainer.append(button);

  return button;
});

interface Position {
  centerLeft: number;
  centerTop: number;
  width: number;
}

// Board coordinates use the same units as the wooden background's viewBox.
function boardPosition(slotIndex: number): Position {
  const angle = ((slotIndex - 1) * Math.PI) / 3;
  const radius = slotIndex === 0 ? 0 : 182;

  return {
    centerLeft: (320 + radius * Math.cos(angle)) / 640,
    centerTop: (284 + radius * Math.sin(angle)) / 580,
    width: 177 / 640,
  };
}

function trayPosition(trayIndex: number): Position {
  if (compactLayout.matches) {
    const firstRow = trayIndex < 4;

    return {
      centerLeft: 0.5 + (firstRow ? trayIndex - 1.5 : trayIndex - 5) * 0.255,
      centerTop: firstRow ? 0.25 : 0.75,
      width: 0.219,
    };
  }

  const columnOffsets = [-0.5, 0.5, -1, 0, 1, -0.5, 0.5];
  const rowOffsets = [-1, -1, 0, 0, 0, 1, 1];

  return {
    centerLeft: 0.5 + columnOffsets[trayIndex] * 0.355,
    centerTop: 0.5 + rowOffsets[trayIndex] * 0.316,
    width: 0.289,
  };
}

export function positionElement(element: HTMLElement, position: Position): void {
  element.style.left = `${position.centerLeft}px`;
  element.style.top = `${position.centerTop}px`;
  element.style.width = `${position.width}px`;
}

export function measurePositions(): Position[] {
  const tableBounds = table.getBoundingClientRect();
  const boardBounds = board.getBoundingClientRect();
  const trayBounds = tray.getBoundingClientRect();

  return dropTargets.map((target, slotIndex) => {
    const onBoard = slotIndex < boardSize;
    const bounds = onBoard ? boardBounds : trayBounds;
    const relative = onBoard ? boardPosition(slotIndex) : trayPosition(slotIndex - boardSize);
    const position = {
      centerLeft: bounds.left - tableBounds.left + relative.centerLeft * bounds.width,
      centerTop: bounds.top - tableBounds.top + relative.centerTop * bounds.height,
      width: relative.width * bounds.width,
    };

    positionElement(target, position);
    return position;
  });
}

const rotatingFaces = tileButtons.map((button) => {
  const face = button.querySelector<SVGGElement>(".rotor");
  if (!face) throw new Error("Tile artwork is missing");
  return face;
});

export function renderBoard(
  slots: Slots,
  positions: Position[],
  score: Score,
  marks: ReadonlyMap<number, number>,
): void {
  slots.forEach((tile, slotIndex) => {
    dropTargets[slotIndex].hidden = slotIndex >= boardSize && tile !== null;
    if (!tile) return;

    const button = tileButtons[tile.tileIndex];
    const edgeNames = shapes.map((_shape, direction) => shapeAtEdge(tileSet, tile, direction));

    positionElement(button, positions[slotIndex]);
    button.disabled = score.solved;
    const mark = score.solved ? undefined : marks.get(tile.tileIndex);
    button.classList.toggle("marked", mark !== undefined);
    button.querySelector(".mark text")!.textContent = String(mark ?? "");
    button.classList.toggle("placed", slotIndex < boardSize);
    rotatingFaces[tile.tileIndex].style.transform = `rotate(${tile.turns * 60}deg)`;

    button.setAttribute(
      "aria-label",
      `Tile ${tile.tileIndex + 1}, ${mark !== undefined ? `marked ${mark}, ` : ""}${locationName(slotIndex)}. Clockwise from right: ${edgeNames.join(", ")}`,
    );
  });

  table.querySelectorAll(".contact").forEach((marker) => marker.remove());

  for (const { firstSlot, secondSlot, matches } of score.contacts) {
    const first = positions[firstSlot];
    const second = positions[secondSlot];
    const marker = document.createElement("div");
    const path = matches ? "M5 10 8.5 13.5 15 6.5" : "M6.5 6.5l7 7m0-7-7 7";

    marker.className = matches ? "contact" : "contact wrong";
    marker.style.left = `${(first.centerLeft + second.centerLeft) / 2}px`;
    marker.style.top = `${(first.centerTop + second.centerTop) / 2}px`;
    marker.innerHTML = `<svg viewBox="0 0 20 20"><path d="${path}"/></svg>`;
    table.append(marker);
  }

  table.classList.toggle("won", score.solved);
}

export function renderMatchCounts(score: Score): string {
  return shapes
    .map((shape) => {
      const [color, path] = symbolArtwork[shape];
      const count = score.counts[shape];

      return `<span aria-label="${shape}: ${count} ${count === 1 ? "match" : "matches"}">
      <svg viewBox="-22 -22 44 44" aria-hidden="true">
        <path d="${path}" fill="${color}"/>
      </svg>
      ${count}
    </span>`;
    })
    .join("");
}
