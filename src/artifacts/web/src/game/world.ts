import { Perlin, seededRandom } from "./noise";
import {
  SURFACE_BASE,
  Tile,
  TILE_DEFS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "./constants";
import { rollShopStock, type ShopEntry } from "./items";

export interface Villager {
  x: number; // tile column the villager stands at
  y: number; // surface tile row the villager stands on top of
  kind: number; // robe color variant (cosmetic)
  stock: ShopEntry[]; // this merchant's random 8-item trade menu
}

export interface Temple {
  x: number; // altar tile column (chamber center)
  y: number; // altar tile row (sits on the chamber floor)
  bossId: string; // temple guardian summoned at this altar
  defeated: boolean; // becomes true once the guardian is slain
}

export interface Chest {
  x: number; // tile column the chest sits in
  y: number; // tile row the chest rests on (floor of its pocket)
  biome: Biome; // biome buried under - decides the loot table
  opened: boolean; // becomes true once looted
}

export interface World {
  width: number;
  height: number;
  tiles: Uint8Array;
  spawnX: number;
  spawnY: number;
  surface: Int16Array; // surface row per column
  villagers: Villager[];
  temples: Temple[];
  finalTemple: Temple | null; // the single great Void Temple housing the final boss
  chests: Chest[];
}

function idx(x: number, y: number): number {
  return y * WORLD_WIDTH + x;
}

export type Biome = "desert" | "grass" | "icy";

// Three biomes spread left-to-right at roughly 30% / 40% / 30% of the width:
// a desert on the far left, a grassy middle, and an icy biome on the far right.
const DESERT_END = Math.floor(WORLD_WIDTH * 0.3);
const ICY_START = Math.floor(WORLD_WIDTH * 0.7);
export function biomeAt(x: number): Biome {
  if (x < DESERT_END) return "desert";
  if (x >= ICY_START) return "icy";
  return "grass";
}

export function generateWorld(seed: string): World {
  const tiles = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT);
  const surface = new Int16Array(WORLD_WIDTH);
  const heightNoise = new Perlin(seed + "-height");
  const caveNoise = new Perlin(seed + "-cave");
  const oreNoise = new Perlin(seed + "-ore");
  const rand = seededRandom(seed + "-features");

  // Surface heightmap
  for (let x = 0; x < WORLD_WIDTH; x++) {
    const n = heightNoise.fbm(x * 0.03, 0.5, 4, 0.5);
    const h = Math.floor(SURFACE_BASE + (n - 0.5) * 46);
    surface[x] = h;
  }

  for (let x = 0; x < WORLD_WIDTH; x++) {
    const sh = surface[x];
    const b = biomeAt(x);
    const surfaceTile = b === "desert" ? Tile.Sand : b === "icy" ? Tile.Snow : Tile.Grass;
    // Desert digs down through sand; icy is snow over normal dirt.
    const subTile = b === "desert" ? Tile.Sand : Tile.Dirt;
    for (let y = 0; y < WORLD_HEIGHT; y++) {
      let tile: Tile = Tile.Air;
      if (y === WORLD_HEIGHT - 1) {
        tile = Tile.Bedrock;
      } else if (y === sh) {
        tile = surfaceTile;
      } else if (y > sh && y < sh + 5) {
        tile = subTile;
      } else if (y > sh) {
        tile = Tile.Stone;
      }
      tiles[idx(x, y)] = tile;
    }
  }

  // Caves: carve where 2D noise crosses a threshold, deeper underground.
  for (let x = 1; x < WORLD_WIDTH - 1; x++) {
    const sh = surface[x];
    for (let y = sh + 6; y < WORLD_HEIGHT - 2; y++) {
      const c = caveNoise.fbm(x * 0.06, y * 0.06, 3, 0.55);
      const depthBias = Math.min(1, (y - sh) / 60);
      if (c > 0.62 - depthBias * 0.12) {
        tiles[idx(x, y)] = Tile.Air;
      }
    }
  }

  // Ore veins in stone
  for (let x = 0; x < WORLD_WIDTH; x++) {
    const sh = surface[x];
    for (let y = sh + 5; y < WORLD_HEIGHT - 2; y++) {
      if (tiles[idx(x, y)] !== Tile.Stone) continue;
      const o = oreNoise.fbm(x * 0.16, y * 0.16, 2, 0.6);
      const depth = y - sh;
      // Lower thresholds + shallower depth gates => denser veins and more
      // frequent rare ores (iron/gold/aether) than before.
      if (o > 0.66) {
        if (depth > 75 && rand() > 0.3) tiles[idx(x, y)] = Tile.AetherCrystal;
        else if (depth > 50) tiles[idx(x, y)] = Tile.GoldOre;
        else if (depth > 25) tiles[idx(x, y)] = Tile.IronOre;
        else tiles[idx(x, y)] = Tile.CoalOre;
      } else if (o > 0.6 && depth > 18) {
        // Extra scattered ore: gold/iron sprinkled deep, coal nearer the surface.
        if (depth > 60 && rand() > 0.6) tiles[idx(x, y)] = Tile.GoldOre;
        else if (depth > 35 && rand() > 0.5) tiles[idx(x, y)] = Tile.IronOre;
        else tiles[idx(x, y)] = Tile.CoalOre;
      }
    }
  }

  // Tiny gemstone veins scattered through the underground at ANY depth, so a
  // lucky pocket can turn up just below the surface or deep down. The previous
  // threshold (g > 0.82) was unreachable: fbm clusters around 0.5 and never
  // exceeds ~0.81 at this scale, so gems never generated. We sample smoother
  // noise (freq 0.3) and gate at g > 0.66 thinned by a rand() roll, which puts
  // gems at roughly 2.9% of underground stone — slightly rarer than aether, in
  // small scattered pockets rather than big veins.
  const gemNoise = new Perlin(seed + "-gem");
  const gemRand = seededRandom(seed + "-gems");
  const GEMS = [Tile.DiamondOre, Tile.RubyOre, Tile.EmeraldOre, Tile.OnyxOre];
  for (let x = 0; x < WORLD_WIDTH; x++) {
    const sh = surface[x];
    for (let y = sh + 5; y < WORLD_HEIGHT - 2; y++) {
      if (tiles[idx(x, y)] !== Tile.Stone) continue;
      const g = gemNoise.fbm(x * 0.3, y * 0.3, 2, 0.6);
      if (g > 0.66 && gemRand() < 0.37) {
        tiles[idx(x, y)] = GEMS[Math.floor(gemRand() * GEMS.length)];
      }
    }
  }

  // Spawn at the middle of the map on the surface
  const spawnCol = Math.floor(WORLD_WIDTH / 2);

  // Decide village house positions up front so trees can avoid them. Otherwise a
  // house carved into a pre-existing tree leaves orphaned floating leaves/logs.
  const houseCols = houseCenters(seed, spawnCol);
  // footprint half (HOUSE_HALF) + flanking torch column + leaf canopy reach (2)
  const TREE_CLEAR = HOUSE_HALF + 3;
  const nearHouse = (x: number) => houseCols.some((cx) => Math.abs(x - cx) <= TREE_CLEAR);

  // Surface decoration per biome: grassy trees, snowy (frost) trees, and cacti.
  for (let x = 2; x < WORLD_WIDTH - 2; x++) {
    const sh = surface[x];
    if (nearHouse(x)) continue;
    const top = tiles[idx(x, sh)];
    const b = biomeAt(x);
    if (b === "grass" && top === Tile.Grass) {
      if (rand() < 0.12) growTreeTiles(tiles, x, sh, rand, Tile.Leaves);
    } else if (b === "icy" && top === Tile.Snow) {
      if (rand() < 0.08) growTreeTiles(tiles, x, sh, rand, Tile.Frost);
    } else if (b === "desert" && top === Tile.Sand) {
      if (rand() < 0.07) growCactus(tiles, x, sh, rand);
    }
  }

  // Village: 5 villager houses spread across the surface, each with merchants.
  const villagers: Villager[] = [];
  buildVillages(tiles, surface, villagers, seed, houseCols);

  // Underground temples: large sealed chambers, each guarding a super-boss.
  const temples: Temple[] = [];
  buildTemples(tiles, surface, temples, seed);

  // The single great Void Temple (~2x a normal temple) deep below, housing the
  // final boss. Built before chests so chests can avoid its chamber.
  const finalTemple = buildFinalTemple(tiles, surface, seed);

  // Buried treasure chests scattered underground, themed to their biome.
  const chests: Chest[] = [];
  buildChests(tiles, surface, chests, seed, temples, finalTemple);

  const spawnRow = surface[spawnCol];
  // clear a little headroom
  for (let y = spawnRow - 4; y < spawnRow; y++) {
    if (y > 0) tiles[idx(spawnCol, y)] = Tile.Air;
  }

  return {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    tiles,
    spawnX: spawnCol,
    spawnY: spawnRow - 3,
    surface,
    villagers,
    temples,
    finalTemple,
    chests,
  };
}

const VILLAGE_HOUSES = 5;
const HOUSE_HALF = 3; // house is (2*HOUSE_HALF + 1) tiles wide
const WALL_H = 4; // wall rows above the ground

// Deterministic house center columns, computed up front so tree decoration can
// avoid them. Spread evenly across the world and kept clear of the spawn column.
function houseCenters(seed: string, spawnCol: number): number[] {
  const rng = seededRandom(seed + "-village");
  const margin = 14;
  const usable = WORLD_WIDTH - margin * 2;
  const slot = Math.floor(usable / VILLAGE_HOUSES);
  const cols: number[] = [];
  for (let i = 0; i < VILLAGE_HOUSES; i++) {
    const base = margin + i * slot + Math.floor(slot / 2);
    let cx = Math.round(base + (rng() - 0.5) * slot * 0.4);
    cx = Math.max(margin, Math.min(WORLD_WIDTH - margin, cx));
    // keep houses clear of the spawn column so spawn headroom never punches one
    if (Math.abs(cx - spawnCol) <= HOUSE_HALF + 2) {
      cx = spawnCol + (HOUSE_HALF + 3) * (cx >= spawnCol ? 1 : -1);
    }
    cols.push(cx);
  }
  return cols;
}

// Place a 2D villager house with a merchant at each precomputed center column.
// Footprints are flattened so houses sit level.
function buildVillages(
  tiles: Uint8Array,
  surface: Int16Array,
  villagers: Villager[],
  seed: string,
  centers: number[],
): void {
  const rng = seededRandom(seed + "-village-build");
  for (const cx of centers) {
    buildHouse(tiles, surface, villagers, cx, rng);
  }
}

function buildHouse(
  tiles: Uint8Array,
  surface: Int16Array,
  villagers: Villager[],
  cx: number,
  rng: () => number,
): void {
  const left = cx - HOUSE_HALF;
  const right = cx + HOUSE_HALF;
  if (left < 2 || right > WORLD_WIDTH - 3) return;

  // Ground level = the lowest surface across the footprint, so the platform
  // never floats over a dip.
  let groundRow = surface[cx];
  for (let x = left; x <= right; x++) groundRow = Math.max(groundRow, surface[x]);
  if (groundRow < WALL_H + 5 || groundRow > WORLD_HEIGHT - 6) return;

  // Flatten the footprint: clear space above, fill dirt below, plank floor on top
  // (a plank floor reads as an indoor house, not a grassy patch).
  for (let x = left; x <= right; x++) {
    for (let y = groundRow - (WALL_H + 4); y < groundRow; y++) {
      if (y >= 0) tiles[idx(x, y)] = Tile.Air;
    }
    for (let y = groundRow + 1; y < groundRow + 5; y++) {
      if (tiles[idx(x, y)] === Tile.Air) tiles[idx(x, y)] = Tile.Dirt;
    }
    tiles[idx(x, groundRow)] = Tile.Plank;
    surface[x] = groundRow;
  }

  // Flatten the two flanking columns and stand a torch on each, so mobs are
  // scared away from the house (done before the roof so the overhang stays).
  for (const ox of [left - 1, right + 1]) {
    if (ox < 1 || ox >= WORLD_WIDTH - 1) continue;
    for (let y = groundRow - (WALL_H + 4); y < groundRow; y++) {
      if (y >= 0) tiles[idx(ox, y)] = Tile.Air;
    }
    for (let y = groundRow + 1; y < groundRow + 5; y++) {
      if (tiles[idx(ox, y)] === Tile.Air) tiles[idx(ox, y)] = Tile.Dirt;
    }
    const bs = biomeAt(ox);
    tiles[idx(ox, groundRow)] = bs === "desert" ? Tile.Sand : bs === "icy" ? Tile.Snow : Tile.Grass;
    surface[ox] = groundRow;
    tiles[idx(ox, groundRow - 1)] = Tile.Torch;
  }

  // Vertical wall rows run from just above the ground up to the ceiling.
  const wallTop = groundRow - WALL_H; // ceiling row
  // Side posts (oak logs) form the left/right walls.
  for (let y = groundRow - 1; y >= wallTop; y--) {
    tiles[idx(left, y)] = Tile.Wood;
    tiles[idx(right, y)] = Tile.Wood;
  }
  // Ceiling: plank across the top.
  for (let x = left; x <= right; x++) tiles[idx(x, wallTop)] = Tile.Plank;

  // Door (walkable) cut into the left wall, two tiles tall.
  tiles[idx(left, groundRow - 1)] = Tile.Door;
  tiles[idx(left, groundRow - 2)] = Tile.Door;
  // Window in the right wall.
  tiles[idx(right, groundRow - 2)] = Tile.Glass;

  // Gabled roof of distinct roof tiles, overhanging by one tile each side.
  const roofBase = wallTop - 1;
  for (let x = left - 1; x <= right + 1; x++) {
    if (x >= 0 && x < WORLD_WIDTH && roofBase >= 0) tiles[idx(x, roofBase)] = Tile.Roof;
  }
  for (let x = left + 1; x <= right - 1; x++) {
    if (roofBase - 1 >= 0) tiles[idx(x, roofBase - 1)] = Tile.Roof;
  }
  if (roofBase - 2 >= 0) tiles[idx(cx, roofBase - 2)] = Tile.Roof;

  // One merchant standing on the floor inside the house, with a random menu.
  villagers.push({
    x: cx,
    y: groundRow,
    kind: Math.floor(rng() * 3),
    stock: rollShopStock(rng),
  });
}

const TEMPLE_COUNT = 4;
const TEMPLE_HALF_W = 11; // chamber interior is ~ (2*HALF_W - 2) wide
const TEMPLE_HALF_H = 7; // chamber interior is ~ (2*HALF_H - 2) tall
// The four temple guardians, one assigned uniquely per temple.
const TEMPLE_BOSSES = ["titan", "lich", "leviathan", "eclipse"];

// Carve large sealed underground chambers (~4 houses in size) of temple brick,
// each with a guardian altar at its centre. Players dig down to uncover them.
function buildTemples(
  tiles: Uint8Array,
  surface: Int16Array,
  temples: Temple[],
  seed: string,
): void {
  const rng = seededRandom(seed + "-temples");
  const margin = TEMPLE_HALF_W + 4;
  const usable = WORLD_WIDTH - margin * 2;
  const slot = Math.floor(usable / TEMPLE_COUNT);
  // Shuffle the guardian roster so each world assigns bosses to slots randomly.
  const bosses = TEMPLE_BOSSES.slice();
  for (let i = bosses.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bosses[i], bosses[j]] = [bosses[j], bosses[i]];
  }

  for (let i = 0; i < TEMPLE_COUNT; i++) {
    const base = margin + i * slot + Math.floor(slot / 2);
    let cx = Math.round(base + (rng() - 0.5) * slot * 0.3);
    cx = Math.max(margin, Math.min(WORLD_WIDTH - margin, cx));

    // Place the chamber well underground, below the deepest surface in its span.
    let deepestSurface = surface[cx];
    for (let x = cx - TEMPLE_HALF_W; x <= cx + TEMPLE_HALF_W; x++) {
      if (x >= 0 && x < WORLD_WIDTH) deepestSurface = Math.max(deepestSurface, surface[x]);
    }
    const top = deepestSurface + 26 + Math.floor(rng() * 18);
    const bottom = top + TEMPLE_HALF_H * 2;
    if (bottom >= WORLD_HEIGHT - 3) continue; // not enough room; skip this one

    const left = cx - TEMPLE_HALF_W;
    const right = cx + TEMPLE_HALF_W;

    // Solid brick shell with a hollow interior.
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        if (x < 1 || x >= WORLD_WIDTH - 1) continue;
        const edge = x <= left + 1 || x >= right - 1 || y <= top + 1 || y >= bottom - 1;
        tiles[idx(x, y)] = edge ? Tile.TempleBrick : Tile.Air;
      }
    }

    // Floor row the player and altar stand on (just inside the shell).
    const floorRow = bottom - 2;
    for (let x = left + 2; x <= right - 2; x++) tiles[idx(x, floorRow)] = Tile.TempleBrick;

    // Decorative interior pillars + wall torches for an "ancient temple" feel.
    for (const px of [left + 4, right - 4]) {
      for (let y = floorRow - 1; y >= top + 2; y--) tiles[idx(px, y)] = Tile.TempleBrick;
    }
    tiles[idx(left + 2, floorRow - 1)] = Tile.Torch;
    tiles[idx(right - 2, floorRow - 1)] = Tile.Torch;

    temples.push({ x: cx, y: floorRow, bossId: bosses[i % bosses.length], defeated: false });
  }
}

const CHEST_COUNT = 16;
const FINAL_HALF_W = 21; // ~2x a normal temple chamber, in tiles
const FINAL_HALF_H = 13;

// True when a tile sits inside (or just around) a temple chamber so chests never
// bury themselves into a temple/final-temple structure.
function insideTempleBounds(
  x: number,
  y: number,
  temples: Temple[],
  finalTemple: Temple | null,
): boolean {
  const check = (t: Temple, halfW: number, halfH: number): boolean => {
    const bottom = t.y + 2;
    const top = bottom - halfH * 2;
    return (
      x >= t.x - halfW - 1 &&
      x <= t.x + halfW + 1 &&
      y >= top - 1 &&
      y <= bottom + 1
    );
  };
  for (const t of temples) {
    if (check(t, TEMPLE_HALF_W, TEMPLE_HALF_H)) return true;
  }
  if (finalTemple && check(finalTemple, FINAL_HALF_W, FINAL_HALF_H)) return true;
  return false;
}

// Scatter buried treasure chests underground, themed to their biome. Chests are
// NOT hollowed out: they overlap whatever solid block is already there (a buried
// chest), require a solid block beneath so they never float, and are kept out of
// temple chambers. The player breaks a chest by mining it; it drops its loot.
function buildChests(
  tiles: Uint8Array,
  surface: Int16Array,
  chests: Chest[],
  seed: string,
  temples: Temple[],
  finalTemple: Temple | null,
): void {
  const rng = seededRandom(seed + "-chests");
  let placed = 0;
  let attempts = 0;
  while (placed < CHEST_COUNT && attempts < CHEST_COUNT * 16) {
    attempts++;
    const cx = 4 + Math.floor(rng() * (WORLD_WIDTH - 8));
    const surf = surface[cx];
    // Bury it somewhere in the upper-to-mid underground, clear of bedrock.
    const depth = 10 + Math.floor(rng() * 42);
    const cy = surf + depth;
    if (cy >= WORLD_HEIGHT - 6) continue;
    // Bury into solid ground (overlap an existing block), never the open sky.
    if (!TILE_DEFS[tiles[idx(cx, cy)] as Tile].solid) continue;
    // Require a solid block directly beneath so the chest never floats.
    if (!TILE_DEFS[tiles[idx(cx, cy + 1)] as Tile].solid) continue;
    // Keep chests out of temple chambers / underground structures.
    if (insideTempleBounds(cx, cy, temples, finalTemple)) continue;
    // Don't stack two chests on the same column too closely.
    if (chests.some((c) => c.x === cx && Math.abs(c.y - cy) < 3)) continue;

    chests.push({ x: cx, y: cy, biome: biomeAt(cx), opened: false });
    placed++;
  }
}

// Carve the single great Void Temple: a sealed chamber about twice the size of a
// normal temple, placed deep below the surface, with a central altar where the
// final boss is challenged.
function buildFinalTemple(
  tiles: Uint8Array,
  surface: Int16Array,
  seed: string,
): Temple | null {
  const rng = seededRandom(seed + "-final");
  const margin = FINAL_HALF_W + 4;
  // Offset from the centre so it doesn't sit directly under spawn.
  const side = rng() < 0.5 ? -1 : 1;
  let cx = Math.round(WORLD_WIDTH / 2 + side * (WORLD_WIDTH * 0.22));
  cx = Math.max(margin, Math.min(WORLD_WIDTH - margin, cx));

  // Below the deepest surface across its full span, and below normal temples.
  let deepestSurface = surface[cx];
  for (let x = cx - FINAL_HALF_W; x <= cx + FINAL_HALF_W; x++) {
    if (x >= 0 && x < WORLD_WIDTH) deepestSurface = Math.max(deepestSurface, surface[x]);
  }
  let top = deepestSurface + 46 + Math.floor(rng() * 10);
  let bottom = top + FINAL_HALF_H * 2;
  if (bottom >= WORLD_HEIGHT - 3) {
    // Clamp upward if there isn't enough vertical room.
    bottom = WORLD_HEIGHT - 4;
    top = bottom - FINAL_HALF_H * 2;
  }
  if (top < 4) return null;

  const left = cx - FINAL_HALF_W;
  const right = cx + FINAL_HALF_W;

  // Thick void-brick shell with a hollow interior.
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (x < 1 || x >= WORLD_WIDTH - 1) continue;
      const edge = x <= left + 1 || x >= right - 1 || y <= top + 1 || y >= bottom - 1;
      tiles[idx(x, y)] = edge ? Tile.VoidBrick : Tile.Air;
    }
  }

  // Floor the altar and player stand on.
  const floorRow = bottom - 2;
  for (let x = left + 2; x <= right - 2; x++) tiles[idx(x, floorRow)] = Tile.VoidBrick;

  // Grand pillars + wall torches.
  for (const px of [left + 5, left + 10, right - 5, right - 10]) {
    for (let y = floorRow - 1; y >= top + 2; y--) tiles[idx(px, y)] = Tile.VoidBrick;
  }
  tiles[idx(left + 2, floorRow - 1)] = Tile.Torch;
  tiles[idx(right - 2, floorRow - 1)] = Tile.Torch;
  tiles[idx(cx, floorRow - 1)] = Tile.Torch;

  return { x: cx, y: floorRow, bossId: "calamity", defeated: false };
}

export function getTile(world: World, x: number, y: number): Tile {
  if (x < 0 || x >= world.width || y < 0 || y >= world.height) return Tile.Bedrock;
  return world.tiles[y * world.width + x] as Tile;
}

export function setTile(world: World, x: number, y: number, tile: Tile): void {
  if (x < 0 || x >= world.width || y < 0 || y >= world.height) return;
  world.tiles[y * world.width + x] = tile;
}

export function isSolid(world: World, x: number, y: number): boolean {
  return TILE_DEFS[getTile(world, x, y)].solid;
}

// Build a tree (trunk + leaf canopy) directly into a raw tile array. Used at
// generation time and reused by growTree() for regrowth.
function growTreeTiles(
  tiles: Uint8Array,
  x: number,
  grassRow: number,
  rng: () => number,
  leafTile: Tile = Tile.Leaves,
): void {
  const treeHeight = 3 + Math.floor(rng() * 3);
  for (let t = 1; t <= treeHeight; t++) {
    if (grassRow - t > 0) tiles[idx(x, grassRow - t)] = Tile.Wood;
  }
  const top = grassRow - treeHeight;
  for (let lx = -2; lx <= 2; lx++) {
    for (let ly = -2; ly <= 1; ly++) {
      const tx = x + lx;
      const ty = top + ly;
      if (
        tx > 0 &&
        tx < WORLD_WIDTH &&
        ty > 0 &&
        Math.abs(lx) + Math.abs(ly) <= 3 &&
        tiles[idx(tx, ty)] === Tile.Air
      ) {
        tiles[idx(tx, ty)] = leafTile;
      }
    }
  }
}

// Build a desert cactus: a short vertical column of cactus tiles on the sand.
function growCactus(
  tiles: Uint8Array,
  x: number,
  groundRow: number,
  rng: () => number,
): void {
  const h = 2 + Math.floor(rng() * 2);
  for (let t = 1; t <= h; t++) {
    if (groundRow - t > 0) tiles[idx(x, groundRow - t)] = Tile.Cactus;
  }
}

// Regrow a tree on an existing world at the given grass column. Returns false
// if the spot is no longer suitable (grass gone or blocked). Regrowth happens
// only in the grassy biome (snowy/desert columns have non-grass surfaces).
export function growTree(world: World, x: number, grassRow: number): boolean {
  if (getTile(world, x, grassRow) !== Tile.Grass) return false;
  if (getTile(world, x, grassRow - 1) !== Tile.Air) return false;
  growTreeTiles(world.tiles, x, grassRow, Math.random);
  return true;
}
