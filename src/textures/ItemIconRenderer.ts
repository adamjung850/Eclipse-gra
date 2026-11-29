/**
 * Ikony przedmiotów (24x24) rysowane wyłącznie prostokątami na całkowitych
 * współrzędnych — bez ścieżek canvasu, które dają rozmyte, antyaliasingowe
 * krawędzie w pixel-arcie.
 */
type Shade = { light: string; mid: string; dark: string };

const WOOD: Shade = { light: '#b07f45', mid: '#7b4d27', dark: '#462c16' };

const MATERIALS: Record<string, Shade> = {
  wood: { light: '#b98a4e', mid: '#8a5a2d', dark: '#4f2f16' },
  stone: { light: '#a3abba', mid: '#757b85', dark: '#41454d' },
  copper: { light: '#ffb184', mid: '#d97441', dark: '#8f3b18' },
  iron: { light: '#e2e8f2', mid: '#8d95a4', dark: '#4f5561' },
  gold: { light: '#fff3ac', mid: '#f0bc2a', dark: '#9c7110' },
  diamond: { light: '#b8ecfd', mid: '#38bdf8', dark: '#0369a1' },
  astral: { light: '#f0c6ff', mid: '#aa44f0', dark: '#54247a' }
};

const fill = (
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number
): void => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

/** Wypełnia maskę prostokątami — pozwala potem cieniować dowolny kształt. */
const stamp = (
  mask: boolean[][],
  rects: Array<[number, number, number, number]>
): void => {
  for (const [x, y, w, h] of rects) {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        if (mask[yy] && mask[yy][xx] !== undefined) mask[yy][xx] = true;
      }
    }
  }
};

/** Rysuje maskę z automatycznym bewelem: góra jasna, dół ciemny, środek bazowy. */
const renderMask = (ctx: CanvasRenderingContext2D, mask: boolean[][], shade: Shade): void => {
  for (let y = 0; y < mask.length; y++) {
    for (let x = 0; x < mask[y].length; x++) {
      if (!mask[y][x]) continue;
      const hasAbove = y > 0 && mask[y - 1][x];
      const hasBelow = y < mask.length - 1 && mask[y + 1][x];
      fill(ctx, hasAbove ? (hasBelow ? shade.mid : shade.dark) : shade.light, x, y, 1, 1);
    }
  }
};

/** Kilof: pionowy trzonek + sierpowata głowica z ostrymi końcami. */
const drawPickaxe = (ctx: CanvasRenderingContext2D, head: Shade): void => {
  fill(ctx, WOOD.mid, 11, 6, 3, 16);
  fill(ctx, WOOD.light, 11, 6, 1, 16);
  fill(ctx, WOOD.dark, 13, 6, 1, 16);
  fill(ctx, WOOD.dark, 10, 20, 4, 2);

  const mask: boolean[][] = Array.from({ length: 24 }, () => new Array<boolean>(24).fill(false));
  stamp(mask, [
    [9, 4, 6, 1],
    [7, 5, 10, 1],
    [5, 6, 14, 1],
    [4, 7, 3, 2],
    [3, 8, 3, 2],
    [2, 9, 3, 2],
    [17, 7, 3, 2],
    [18, 8, 3, 2],
    [19, 9, 3, 2]
  ]);
  renderMask(ctx, mask, head);
};

/** Miecz: pionowa klinga ze szpicem, jelec, rękojeść, głowica. */
const drawSword = (
  ctx: CanvasRenderingContext2D,
  blade: Shade,
  guard: Shade,
  bladeTop = 4,
  guardY = 16,
  gripTop = 19,
  guardHalfWidth = 6
): void => {
  fill(ctx, blade.mid, 10, bladeTop, 4, guardY - bladeTop);
  fill(ctx, blade.light, 10, bladeTop, 1, guardY - bladeTop);
  fill(ctx, blade.dark, 13, bladeTop, 1, guardY - bladeTop);

  fill(ctx, blade.mid, 10, bladeTop - 1, 4, 1);
  fill(ctx, blade.light, 10, bladeTop - 1, 1, 1);
  fill(ctx, blade.mid, 11, bladeTop - 2, 2, 1);

  fill(ctx, guard.mid, 12 - guardHalfWidth, guardY, guardHalfWidth * 2, 3);
  fill(ctx, guard.light, 12 - guardHalfWidth, guardY, guardHalfWidth * 2, 1);
  fill(ctx, guard.dark, 12 - guardHalfWidth, guardY + 2, guardHalfWidth * 2, 1);

  fill(ctx, WOOD.mid, 10, gripTop, 3, 2);
  fill(ctx, WOOD.light, 10, gripTop, 1, 2);
  fill(ctx, WOOD.dark, 12, gripTop, 1, 2);

  fill(ctx, guard.mid, 9, gripTop + 2, 5, 2);
  fill(ctx, guard.light, 9, gripTop + 2, 5, 1);
};

const drawDagger = (ctx: CanvasRenderingContext2D, blade: Shade): void => {
  drawSword(ctx, blade, MATERIALS.iron, 6, 14, 16, 5);
  fill(ctx, MATERIALS.gold.mid, 10, 13, 4, 1);
};

const drawSpear = (ctx: CanvasRenderingContext2D, tip: Shade): void => {
  fill(ctx, WOOD.mid, 11, 7, 3, 16);
  fill(ctx, WOOD.light, 11, 7, 1, 16);
  fill(ctx, WOOD.dark, 13, 7, 1, 16);

  fill(ctx, tip.mid, 11, 2, 2, 1);
  fill(ctx, tip.mid, 10, 3, 4, 3);
  fill(ctx, tip.mid, 11, 6, 2, 1);

  fill(ctx, tip.light, 11, 2, 1, 1);
  fill(ctx, tip.light, 10, 3, 1, 3);
  fill(ctx, tip.dark, 13, 3, 1, 3);
  fill(ctx, tip.dark, 12, 6, 1, 1);

  fill(ctx, MATERIALS.iron.dark, 10, 7, 4, 1);
};

const drawBow = (ctx: CanvasRenderingContext2D): void => {
  for (let y = 2; y <= 21; y++) {
    const t = (y - 2) / 19;
    const x = 14 - Math.round(9 * Math.sin(Math.PI * t));
    fill(ctx, WOOD.mid, x, y, 2, 1);
    fill(ctx, WOOD.light, x, y, 1, 1);
  }

  fill(ctx, '#e8eef7', 14, 3, 1, 18);

  fill(ctx, '#cbd5e1', 6, 11, 9, 1);
  fill(ctx, '#e2e8f0', 15, 10, 1, 3);
  fill(ctx, '#e2e8f0', 16, 11, 1, 1);
  fill(ctx, '#94a3b8', 5, 11, 1, 1);
};

const drawStaff = (ctx: CanvasRenderingContext2D, gem: Shade): void => {
  fill(ctx, WOOD.mid, 11, 8, 3, 14);
  fill(ctx, WOOD.light, 11, 8, 1, 14);
  fill(ctx, WOOD.dark, 13, 8, 1, 14);

  fill(ctx, MATERIALS.iron.mid, 9, 6, 7, 3);
  fill(ctx, MATERIALS.iron.light, 9, 6, 7, 1);
  fill(ctx, MATERIALS.iron.dark, 9, 8, 7, 1);

  fill(ctx, gem.mid, 11, 1, 2, 1);
  fill(ctx, gem.mid, 10, 2, 4, 1);
  fill(ctx, gem.mid, 9, 3, 6, 2);
  fill(ctx, gem.mid, 10, 5, 4, 1);

  fill(ctx, gem.light, 10, 2, 2, 1);
  fill(ctx, gem.light, 9, 3, 3, 2);
  fill(ctx, gem.dark, 14, 3, 1, 2);
  fill(ctx, '#ffffff', 11, 3, 1, 1);
};

const drawTorch = (ctx: CanvasRenderingContext2D): void => {
  fill(ctx, WOOD.mid, 10, 10, 3, 12);
  fill(ctx, WOOD.light, 10, 10, 1, 12);
  fill(ctx, WOOD.dark, 12, 10, 1, 12);

  fill(ctx, '#33251a', 9, 8, 5, 3);
  fill(ctx, '#4f3a26', 9, 8, 5, 1);

  fill(ctx, '#ff8c1a', 9, 4, 6, 4);
  fill(ctx, '#ff8c1a', 10, 2, 4, 2);
  fill(ctx, '#ff8c1a', 11, 1, 2, 1);
  fill(ctx, '#ffc93c', 10, 4, 4, 3);
  fill(ctx, '#ffc93c', 11, 3, 2, 1);
  fill(ctx, '#fff6c2', 11, 5, 2, 2);
};

const drawWorkbench = (ctx: CanvasRenderingContext2D): void => {
  fill(ctx, '#a97843', 2, 5, 20, 3);
  fill(ctx, '#c08d52', 2, 5, 20, 1);
  fill(ctx, '#7c4f28', 2, 8, 20, 2);

  fill(ctx, '#7c4f28', 7, 5, 1, 3);
  fill(ctx, '#7c4f28', 12, 5, 1, 3);
  fill(ctx, '#7c4f28', 17, 5, 1, 3);

  fill(ctx, '#8a5a2d', 4, 10, 3, 11);
  fill(ctx, '#6d4522', 6, 10, 1, 11);
  fill(ctx, '#8a5a2d', 17, 10, 3, 11);
  fill(ctx, '#6d4522', 19, 10, 1, 11);
  fill(ctx, '#6d4522', 7, 16, 10, 2);
};

const drawFurnace = (ctx: CanvasRenderingContext2D): void => {
  fill(ctx, '#5b6068', 3, 4, 18, 17);
  fill(ctx, '#6f757f', 3, 4, 18, 2);
  fill(ctx, '#464b53', 3, 19, 18, 2);

  fill(ctx, '#4e535b', 3, 9, 18, 1);
  fill(ctx, '#4e535b', 3, 14, 18, 1);
  fill(ctx, '#4e535b', 8, 4, 1, 5);
  fill(ctx, '#4e535b', 15, 4, 1, 5);
  fill(ctx, '#4e535b', 11, 9, 1, 5);
  fill(ctx, '#4e535b', 6, 14, 1, 5);
  fill(ctx, '#4e535b', 16, 14, 1, 5);

  fill(ctx, '#191b1f', 7, 11, 10, 8);
  fill(ctx, '#2b2f36', 8, 12, 8, 7);

  fill(ctx, '#e2571b', 9, 15, 6, 4);
  fill(ctx, '#ffa03c', 10, 16, 4, 3);
  fill(ctx, '#ffe28a', 11, 17, 2, 2);
};

const drawAnvil = (ctx: CanvasRenderingContext2D): void => {
  fill(ctx, '#3a3f4b', 4, 17, 16, 4);
  fill(ctx, '#4b515f', 4, 17, 16, 1);

  fill(ctx, '#4b515f', 8, 12, 8, 5);
  fill(ctx, '#5a6275', 8, 12, 8, 1);

  fill(ctx, '#5a6275', 2, 7, 20, 5);
  fill(ctx, '#7b859e', 2, 7, 20, 1);
  fill(ctx, '#3a3f4b', 2, 11, 20, 1);
  fill(ctx, '#5a6275', 0, 8, 2, 3);
  fill(ctx, '#7b859e', 0, 8, 2, 1);
};

const drawArmorerTable = (ctx: CanvasRenderingContext2D): void => {
  fill(ctx, '#4f3419', 3, 13, 3, 9);
  fill(ctx, '#4f3419', 18, 13, 3, 9);
  fill(ctx, '#6d4522', 4, 13, 1, 9);
  fill(ctx, '#6d4522', 19, 13, 1, 9);
  fill(ctx, '#4f3419', 6, 18, 12, 2);

  fill(ctx, '#7b4d27', 1, 9, 22, 5);
  fill(ctx, '#b07f45', 1, 9, 22, 2);
  fill(ctx, '#462c16', 1, 13, 22, 1);

  fill(ctx, '#8f3b18', 5, 4, 3, 5);
  fill(ctx, '#8f3b18', 16, 4, 3, 5);
  fill(ctx, '#d97441', 6, 1, 12, 8);
  fill(ctx, '#d97441', 5, 4, 2, 4);
  fill(ctx, '#d97441', 17, 4, 2, 4);
  fill(ctx, '#f59a67', 7, 1, 10, 3);
  fill(ctx, '#f59a67', 5, 4, 2, 1);
  fill(ctx, '#f59a67', 17, 4, 2, 1);
  fill(ctx, '#8f3b18', 6, 7, 12, 2);
  fill(ctx, '#f7c9a6', 8, 2, 1, 1);
};

const drawIngot = (ctx: CanvasRenderingContext2D, shade: Shade): void => {
  fill(ctx, shade.light, 8, 8, 10, 1);
  fill(ctx, shade.light, 6, 9, 13, 1);
  fill(ctx, shade.light, 5, 10, 15, 1);
  fill(ctx, shade.mid, 5, 11, 15, 5);
  fill(ctx, shade.dark, 6, 16, 13, 1);
  fill(ctx, shade.dark, 19, 10, 1, 6);
};

export class ItemIconRenderer {
  public static generate(scene: Phaser.Scene): void {
    const S = 24;

    const drawIcon = (key: string, drawFn: (ctx: CanvasRenderingContext2D) => void): void => {
      if (scene.textures.exists(key)) return;
      const canvas = scene.textures.createCanvas(key, S, S);
      if (!canvas) return;
      const ctx = canvas.context;
      ctx.imageSmoothingEnabled = false;
      drawFn(ctx);
      canvas.refresh();
    };

    drawIcon('icon_wooden_pickaxe', (ctx) => drawPickaxe(ctx, MATERIALS.wood));
    drawIcon('icon_pickaxe', (ctx) => drawPickaxe(ctx, MATERIALS.copper));
    drawIcon('icon_stone_pickaxe', (ctx) => drawPickaxe(ctx, MATERIALS.stone));
    drawIcon('icon_iron_pickaxe', (ctx) => drawPickaxe(ctx, MATERIALS.iron));
    drawIcon('icon_gold_pickaxe', (ctx) => drawPickaxe(ctx, MATERIALS.gold));
    drawIcon('icon_astral_pickaxe', (ctx) => drawPickaxe(ctx, MATERIALS.astral));
    drawIcon('icon_diamond_pickaxe', (ctx) => drawPickaxe(ctx, MATERIALS.diamond));

    drawIcon('icon_wooden_sword', (ctx) => drawSword(ctx, MATERIALS.wood, WOOD));
    drawIcon('icon_sword', (ctx) => drawSword(ctx, MATERIALS.copper, MATERIALS.gold));
    drawIcon('icon_stone_sword', (ctx) =>
      drawSword(ctx, MATERIALS.stone, MATERIALS.wood, 5, 15, 18, 5)
    );
    drawIcon('icon_iron_sword', (ctx) =>
      drawSword(ctx, MATERIALS.iron, MATERIALS.gold)
    );
    drawIcon('icon_diamond_sword', (ctx) =>
      drawSword(ctx, MATERIALS.diamond, MATERIALS.gold)
    );
    drawIcon('icon_astral_blade', (ctx) =>
      drawSword(ctx, MATERIALS.astral, MATERIALS.iron)
    );
    drawIcon('icon_dagger', (ctx) => drawDagger(ctx, MATERIALS.iron));

    drawIcon('icon_spear', (ctx) => drawSpear(ctx, MATERIALS.iron));
    drawIcon('icon_bow', (ctx) => drawBow(ctx));
    drawIcon('icon_staff', (ctx) => drawStaff(ctx, MATERIALS.diamond));

    drawIcon('icon_torch', (ctx) => drawTorch(ctx));

    drawIcon('icon_workbench', (ctx) => drawWorkbench(ctx));
    drawIcon('icon_furnace', (ctx) => drawFurnace(ctx));
    drawIcon('icon_anvil', (ctx) => drawAnvil(ctx));
    drawIcon('icon_armorer_table', (ctx) => drawArmorerTable(ctx));

    drawIcon('icon_copper_bar', (ctx) => drawIngot(ctx, MATERIALS.copper));
    drawIcon('icon_iron_bar', (ctx) => drawIngot(ctx, MATERIALS.iron));
    drawIcon('icon_gold_bar', (ctx) => drawIngot(ctx, MATERIALS.gold));
  }
}
