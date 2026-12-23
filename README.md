# Hexasep

Drag the seven tiles onto the board. Click or tap a tile to rotate it 60° clockwise. Drop one tile on another to swap them. To win, match all 12 pairs of touching edges. A solved board has exactly two pairs of each shape.

Everyone gets the same new puzzle each day, starting at midnight local time. The date seeds the choice of tiles, and each set has one solution, not counting rotations of the whole board. The timer keeps running if you reset the tiles.

## Development

Use Node.js 22.13 or newer and npm. Install the development tools and start the local server:

```sh
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:8000/). The server recompiles TypeScript as you edit. Refresh the page to see changes.

Run `npm test` to check the puzzle rules. Run `npm run build` to type-check the project and generate the browser script.

## Deployment

Each push to `main` runs the [Pages workflow](.github/workflows/pages.yml). It installs the locked dependencies, runs the tests, checks the TypeScript types, and builds the game. If every step passes, the workflow publishes the game to [hexasep.hardyethan.com](https://hexasep.hardyethan.com/) on GitHub Pages. The published files are the HTML, stylesheet, artwork, and compiled script.

