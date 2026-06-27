import { useEffect, useRef } from "react";
import {
  GRAVITY,
  JUMP_VELOCITY,
  MAX_FALL,
  MOVE_SPEED,
  REACH,
  Tile,
  TILE_DEFS,
  TILE_SIZE,
} from "../game/constants";
import { biomeAt, getTile, growTree, isSolid, setTile, type Biome, type Chest } from "../game/world";
import { ITEMS, MOBS, type MobDef } from "../game/items";
import { store } from "../game/store";
import { Sound } from "../game/sound";
import type { PowerId } from "../game/powers";

// Day/night cycle length: a full day is 8 minutes (4 min of day, 4 min of night),
// so the world transitions day->night and night->day every 4 minutes.
const DAY_CYCLE = 480; // seconds for a full day+night

// Global rain weather: rains for 3 minutes, then clear for 6 minutes, repeating
// (a 9-minute cycle). Rain falls over every biome's open sky, unlike the
// biome-specific sand/snow layers.
const RAIN_PERIOD = 540; // 9 minutes per full rain cycle
const RAIN_DURATION = 180; // 3 minutes of rain at the start of each cycle

function lerpHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ar = (pa >> 16) & 255, ag = (pa >> 8) & 255, ab = pa & 255;
  const br = (pb >> 16) & 255, bg = (pb >> 8) & 255, bb = pb & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

// One out-of-combat ability per power, triggered with G (15s shared cooldown).
const OVERWORLD_ABILITIES: Record<PowerId, { name: string; msg: string }> = {
  earth: { name: "Quake Break", msg: "You shatter the earth around you." },
  fire: { name: "Blazing Aura", msg: "Flames engulf you; mobs recoil." },
  water: { name: "Tide Skate", msg: "You skate toward your cursor." },
  air: { name: "Sky Dance", msg: "The wind grants you extra mid-air jumps." },
  gravity: { name: "Invert", msg: "Gravity flips around you." },
  cutting: { name: "Precise Dismantle", msg: "A precise arc cuts everything ahead." },
  blood: { name: "Blood Ward", msg: "A blood shield surrounds you." },
  foresight: { name: "Time Freeze", msg: "Time grinds to a halt." },
};
const ABILITY_COOLDOWN = 15;

interface Mob {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mobId: string;
  facing: number;
  onGround: boolean;
  jumpCd: number;
}

const PW = TILE_SIZE * 0.7;
const PH = TILE_SIZE * 1.7;

export default function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    const world = store.world;
    if (!world) return;

    let raf = 0;
    const keys: Record<string, boolean> = {};
    const mouse = { x: 0, y: 0, down: false, right: false };
    const mobs: Mob[] = [];
    const fallingLeaves: { x: number; y: number; vy: number; landed: number; tile: Tile }[] = [];
    const treeRegrow: { col: number; grassRow: number; t: number }[] = [];
    // Generic visual particles (ability effects). World-space coords.
    const particles: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      maxLife: number;
      color: string;
      size: number;
      grav: number;
    }[] = [];
    let mobIdSeq = 1;
    let spawnTimer = 0;
    let regenTimer = 0;
    let mineProgress = 0;
    let mineTarget = "";
    let combatCd = 0;
    let lastTime = performance.now();

    // ---- overworld ability state (G) ----
    let abilityCd = 0; // shared 15s cooldown
    let fireBuff = 0; // fire: flaming aura remaining (s)
    let fireRadius = 5; // fire: fear radius in tiles (scales with level)
    let airBuff = 0; // air: multi-jump window remaining (s)
    let airMaxJumps = 3; // air: jumps allowed before landing (scales with level)
    let jumpsUsed = 0; // jumps since last grounded (for multi-jump)
    let jumpHeld = false; // edge-detect the jump key
    let gdir = 1; // gravity direction: 1 = down, -1 = flipped up
    let freezeTime = 0; // foresight: time-freeze remaining (s)
    let bloodCharges = 0; // blood: remaining shield hits it can absorb
    let bloodImmunityDur = 1; // blood: immunity granted per absorbed hit (s)
    let immunityTime = 0; // blood: post-shield immunity remaining (s)
    let dashTime = 0; // water: skate-dash remaining (s)
    let dashVx = 0;
    let dashVy = 0;
    let dashFollow = false; // water: steer toward the live cursor each tick
    let dashSpeed = 0; // water: glide speed magnitude
    let shake = 0; // screen-shake magnitude (px), decays over time
    // day/night cycle clock (seconds, advances in step). Start near morning.
    let dayTime = DAY_CYCLE * 0.05;
    // rain clock: starts mid-cycle so the world begins with clear skies.
    let rainTime = RAIN_DURATION;
    // drifting sky clouds (screen-space band that tiles + parallaxes with camera)
    const CLOUD_SPAN = 2400;
    const clouds = Array.from({ length: 16 }, () => ({
      x: Math.random() * CLOUD_SPAN,
      y: 20 + Math.random() * 220,
      s: 0.6 + Math.random() * 1.3,
      vx: 5 + Math.random() * 12,
    }));
    // biome weather: screen-space particle layers that only render over their own
    // biome's columns (drifting sand in the desert, falling snow in the icy biome).
    // Each particle is positioned in screen space and wrapped to the viewport; at
    // draw time we look up the biome under it so a border shows sand on the desert
    // side and snow on the icy side simultaneously.
    const sandGusts = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: 140 + Math.random() * 160,
      vy: -10 + Math.random() * 40,
      len: 4 + Math.random() * 7,
    }));
    const snowFlakes = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vy: 24 + Math.random() * 36,
      sway: 8 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      size: 1 + Math.floor(Math.random() * 2),
    }));
    // global rain: fast-falling slightly-slanted streaks over any biome's open sky,
    // only active during the rain window of the rain cycle.
    const rainDrops = Array.from({ length: 170 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vy: 200 + Math.random() * 140,
      len: 7 + Math.random() * 9,
    }));
    // storm reinforcements: extra sand/snow that only appear DURING the rain window,
    // so the desert gusts harder and the icy biome snows heavier when it rains.
    const stormSand = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: 140 + Math.random() * 160,
      vy: -10 + Math.random() * 40,
      len: 4 + Math.random() * 7,
    }));
    const stormSnow = Array.from({ length: 80 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vy: 24 + Math.random() * 36,
      sway: 8 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      size: 1 + Math.floor(Math.random() * 2),
    }));
    // cutting: progressive column-by-column cut queue
    let cutQueue: { gx: number; gyTop: number; gyBottom: number }[] = [];
    let cutTimer = 0;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      ctx.imageSmoothingEnabled = false;
    }
    resize();
    window.addEventListener("resize", resize);

    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = true;
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
      const num = parseInt(e.key, 10);
      if (!Number.isNaN(num) && num >= 1 && num <= 9) {
        store.setHotbar(num - 1);
        Sound.select();
      }
      // Q deletes one of the held item.
      if (e.key.toLowerCase() === "q") {
        if (store.deleteHotbarItem()) Sound.break();
      }
      // G casts the active power's out-of-combat ability.
      if (e.key.toLowerCase() === "g") {
        castAbility();
      }
      // E challenges the final-boss altar, else a nearby temple guardian,
      // else opens a nearby shop. (Chests are mined, not opened with E.)
      if (e.key.toLowerCase() === "e") {
        if (!tryChallengeFinal() && !tryChallengeTemple()) tryOpenShop();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    const onMouseMove = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    };
    const onMouseDown = (e: MouseEvent) => {
      Sound.init();
      if (e.button === 0) {
        // Holding a usable item (teleport scroll / boss summon) consumes the
        // click instead of mining.
        if (!tryUseHeldItem()) mouse.down = true;
      }
      if (e.button === 2) mouse.right = true;
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        mouse.down = false;
        mineProgress = 0;
        mineTarget = "";
      }
      if (e.button === 2) mouse.right = false;
    };
    const onContext = (e: Event) => e.preventDefault();
    const onWheel = (e: WheelEvent) => {
      const dir = e.deltaY > 0 ? 1 : -1;
      const inv = store.getSnapshot().inventory;
      if (inv.length === 0) return;
      const next = (store.getSnapshot().hotbarIndex + dir + Math.min(inv.length, 9)) % Math.min(inv.length, 9);
      store.setHotbar(next);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    canvas.addEventListener("contextmenu", onContext);
    canvas.addEventListener("wheel", onWheel, { passive: true });

    function collidesAt(px: number, py: number): boolean {
      const left = Math.floor(px / TILE_SIZE);
      const right = Math.floor((px + PW - 1) / TILE_SIZE);
      const top = Math.floor(py / TILE_SIZE);
      const bottom = Math.floor((py + PH - 1) / TILE_SIZE);
      for (let ty = top; ty <= bottom; ty++) {
        for (let tx = left; tx <= right; tx++) {
          if (isSolid(world!, tx, ty)) return true;
        }
      }
      return false;
    }

    function entityCollides(px: number, py: number, w: number, h: number): boolean {
      const left = Math.floor(px / TILE_SIZE);
      const right = Math.floor((px + w - 1) / TILE_SIZE);
      const top = Math.floor(py / TILE_SIZE);
      const bottom = Math.floor((py + h - 1) / TILE_SIZE);
      for (let ty = top; ty <= bottom; ty++) {
        for (let tx = left; tx <= right; tx++) {
          if (isSolid(world!, tx, ty)) return true;
        }
      }
      return false;
    }

    function bestToolPower(): number {
      let best = 1;
      for (const s of store.getSnapshot().inventory) {
        const def = ITEMS[s.id];
        if (def?.toolPower && def.toolPower > best) best = def.toolPower;
      }
      return best;
    }

    function trySpawnMob() {
      if (mobs.length >= 6) return;
      const p = store.player;
      const playerCol = Math.floor(p.x / TILE_SIZE);
      const playerRow = Math.floor(p.y / TILE_SIZE);
      const depth = playerRow - world!.surface[clampCol(playerCol)];
      // pick a column near the player but off the immediate area FIRST, so biome
      // filtering keys off the actual spawn column (mobs can land in a different
      // biome than the player when near a biome border).
      const side = Math.random() < 0.5 ? -1 : 1;
      const dist = 9 + Math.floor(Math.random() * 8);
      const col = clampCol(playerCol + side * dist);
      // candidate mobs by depth band (bosses are summoned, never spawned).
      // Biome-locked mobs (desert/icy/grass surface hostiles) only spawn in
      // their own biome; mobs with no biome (passive animals, underground) spawn
      // anywhere their depth band allows.
      const spawnBiome = biomeAt(col);
      const candidates = Object.values(MOBS).filter(
        (m) =>
          !m.boss &&
          depth >= m.minDepth - 6 &&
          (m.maxDepth === undefined || depth <= m.maxDepth) &&
          (m.biome === undefined || m.biome === spawnBiome),
      );
      if (candidates.length === 0) return;
      const def = candidates[Math.floor(Math.random() * candidates.length)];
      // find a solid surface in that column near player's row
      let spawnRow = -1;
      for (let dy = -6; dy <= 10; dy++) {
        const row = playerRow + dy;
        if (
          row > 1 &&
          row < world!.height - 2 &&
          !isSolid(world!, col, row) &&
          !isSolid(world!, col, row - 1) &&
          isSolid(world!, col, row + 1)
        ) {
          spawnRow = row;
          break;
        }
      }
      if (spawnRow < 0) return;
      // Don't spawn near fire: torches keep mobs away.
      if (nearestTorch(col * TILE_SIZE + TILE_SIZE / 2, spawnRow * TILE_SIZE + TILE_SIZE / 2, 7)) return;
      mobs.push({
        id: mobIdSeq++,
        x: col * TILE_SIZE + 2,
        y: spawnRow * TILE_SIZE,
        vx: 0,
        vy: 0,
        mobId: def.id,
        facing: -side,
        onGround: false,
        jumpCd: 0,
      });
    }

    function clampCol(c: number): number {
      return Math.max(0, Math.min(world!.width - 1, c));
    }

    // Left-click use for held utility items. Returns true if the click was consumed.
    function tryUseHeldItem(): boolean {
      const hot = store.getHotbarItem();
      if (!hot) return false;
      const def = ITEMS[hot.id];
      if (!def?.useAction) return false;
      const p = store.player;
      if (def.useAction === "teleport") {
        const col = clampCol(Math.floor((p.x + PW / 2) / TILE_SIZE));
        const surfaceRow = world!.surface[col];
        if (store.removeItem(hot.id, 1)) {
          p.x = col * TILE_SIZE + 2;
          p.y = (surfaceRow - 3) * TILE_SIZE;
          p.vx = 0;
          p.vy = 0;
          Sound.confirm();
          store.setMessage("The scroll whisks you to the surface.");
        }
        return true;
      }
      if (def.useAction === "summon" && def.summonBoss) {
        if (store.removeItem(hot.id, 1)) {
          mobs.length = 0;
          store.startCombat(def.summonBoss);
        }
        return true;
      }
      return false;
    }

    // Cast the active power's overworld ability (bound to G).
    function castAbility() {
      // Abilities are overworld-only; GameCanvas stays mounted during combat.
      if (store.getSnapshot().screen !== "overworld") return;
      if (abilityCd > 0) return;
      const power = store.getSnapshot().activePower;
      if (!power) return;
      const p = store.player;
      const pcx = Math.floor((p.x + PW / 2) / TILE_SIZE);
      const pcy = Math.floor((p.y + PH / 2) / TILE_SIZE);
      // Power level (1-5) makes the overworld ability stronger.
      const lvl = Math.max(1, store.getPowerLevel(power));

      switch (power) {
        case "earth": {
          // Break mineable blocks in a square that grows with level (4x4 -> 12x12).
          const r = lvl + 1; // half-extent in tiles
          for (let dy = -r; dy <= r - 1; dy++) {
            for (let dx = -r; dx <= r - 1; dx++) {
              breakBlockAt(pcx + dx, pcy + dy);
            }
          }
          // dust + rock debris
          burst(p.x + PW / 2, p.y + PH / 2, 12 + lvl * 4, 5, "#9a6a3c", 4, 0.7, 0.25);
          burst(p.x + PW / 2, p.y + PH / 2, 8 + lvl * 2, 3, "#6f4a28", 3, 0.6, 0.25);
          shake = 9 + lvl;
          Sound.quake();
          break;
        }
        case "fire": {
          // Longer aura and wider fear radius at higher levels.
          fireBuff = 6 + lvl * 2;
          fireRadius = 4 + lvl;
          Sound.blaze();
          break;
        }
        case "water": {
          // Skate toward the cursor; faster and longer with level.
          const cam = getCamera();
          const wmx = mouse.x + cam.x;
          const wmy = effMouseY() + cam.y;
          let dx = wmx - (p.x + PW / 2);
          let dy = wmy - (p.y + PH / 2);
          const len = Math.hypot(dx, dy) || 1;
          dx /= len;
          dy /= len;
          // Gentle per-tick push for a smooth glide over ~4s; level = faster glide.
          const speed = 3 + lvl * 0.7;
          dashVx = dx * speed;
          dashVy = dy * speed;
          dashSpeed = speed;
          dashFollow = true; // keep steering toward the live cursor while gliding
          dashTime = 4;
          Sound.skate();
          break;
        }
        case "air": {
          // More jumps and a longer window with level (3 -> 7 jumps).
          airBuff = 6 + lvl * 2;
          airMaxJumps = 2 + lvl;
          Sound.skyDance();
          break;
        }
        case "gravity": {
          gdir = -gdir;
          p.vy = 0;
          // Flipping launches nearby mobs; force and radius scale with level.
          const radius = (3 + lvl) * TILE_SIZE;
          for (const m of mobs) {
            const d = Math.hypot(m.x - p.x, m.y - p.y);
            if (d < radius) {
              m.vy = -6 - lvl * 1.5;
              m.vx = (m.x < p.x ? -1 : 1) * (2 + lvl);
            }
          }
          // gravity-warp burst
          burst(p.x + PW / 2, p.y + PH / 2, 14 + lvl * 3, 4, "#7d4fff", 4, 0.7, 0);
          burst(p.x + PW / 2, p.y + PH / 2, 8 + lvl, 6, "#bfa3ff", 2, 0.6, 0);
          shake = 7 + lvl;
          Sound.invert();
          break;
        }
        case "cutting": {
          // Cut a rectangle ahead; wider and taller with level. Rather than
          // shattering instantly, queue each column to be cut in sequence so the
          // slash visibly sweeps outward (handled in step()).
          const dir = p.facing >= 0 ? 1 : -1;
          const reach = 8 + lvl * 2; // tiles wide
          const tall = Math.ceil(lvl / 2); // tiles above center (plus the center row)
          cutQueue = [];
          for (let i = 1; i <= reach; i++) {
            cutQueue.push({ gx: pcx + dir * i, gyTop: pcy - tall, gyBottom: pcy });
          }
          cutTimer = 0; // fire the first column on the next tick
          Sound.slash();
          break;
        }
        case "blood": {
          // Absorb more hits and grant longer immunity per hit with level.
          bloodCharges = lvl;
          bloodImmunityDur = 0.6 + lvl * 0.3;
          Sound.ward();
          break;
        }
        case "foresight": {
          // Longer time-freeze with level (3s -> 7s).
          freezeTime = 2 + lvl;
          Sound.freeze();
          break;
        }
      }
      // Gravity's overworld flip is a mild effect (it only matters when mobs are
      // near), so instead of a stronger effect it earns a SHORTER cooldown as it
      // levels: 15s at Lv1 down to 5s at Lv5. Every other power keeps the 15s.
      abilityCd =
        power === "gravity"
          ? Math.max(5, ABILITY_COOLDOWN - (lvl - 1) * 2.5)
          : ABILITY_COOLDOWN;
      store.setMessage(OVERWORLD_ABILITIES[power].msg);
    }

    // Break a single mineable tile, granting its drop and handling tree side-effects.
    function breakBlockAt(tx: number, ty: number) {
      const tile = getTile(world!, tx, ty);
      if (tile === Tile.Air) return;
      const def = TILE_DEFS[tile];
      if (!def.mineable) return;
      setTile(world!, tx, ty, Tile.Air);
      if (def.drop) store.addItem(def.drop);
      if (tile === Tile.Wood || isLeaf(tile)) detachUnsupportedLeaves(tx, ty);
      if (tile === Tile.Wood) scheduleRegrow(tx, ty);
    }

    // Screen->world Y helper that accounts for the flipped (gravity-inverted) view.
    function effMouseY(): number {
      return gdir < 0 ? canvas.height - mouse.y : mouse.y;
    }

    // Mobs are afraid of fire: find the nearest placed torch within a radius (in pixels).
    function nearestTorch(px: number, py: number, radiusTiles: number): { x: number; y: number } | null {
      const ccol = Math.floor(px / TILE_SIZE);
      const crow = Math.floor(py / TILE_SIZE);
      let best: { x: number; y: number } | null = null;
      let bestD = Infinity;
      for (let dy = -radiusTiles; dy <= radiusTiles; dy++) {
        for (let dx = -radiusTiles; dx <= radiusTiles; dx++) {
          const col = ccol + dx;
          const row = crow + dy;
          if (getTile(world!, col, row) !== Tile.Torch) continue;
          const tx = col * TILE_SIZE + TILE_SIZE / 2;
          const ty = row * TILE_SIZE + TILE_SIZE / 2;
          const d = Math.hypot(tx - px, ty - py);
          if (d < bestD) {
            bestD = d;
            best = { x: tx, y: ty };
          }
        }
      }
      return best;
    }

    // Leaf-family tiles: regular grass-tree leaves and icy-tree frost canopies.
    function isLeaf(t: Tile): boolean {
      return t === Tile.Leaves || t === Tile.Frost;
    }

    // A leaf is supported if it can reach a Wood tile through adjacent leaves.
    function leafSupported(lx: number, ly: number): boolean {
      const visited = new Set<string>([`${lx},${ly}`]);
      const queue: [number, number, number][] = [[lx, ly, 0]];
      while (queue.length) {
        const [cx, cy, d] = queue.shift()!;
        if (d > 6) continue;
        for (const [nx, ny] of [
          [cx + 1, cy],
          [cx - 1, cy],
          [cx, cy + 1],
          [cx, cy - 1],
        ] as const) {
          const t = getTile(world!, nx, ny);
          if (t === Tile.Wood) return true;
          if (isLeaf(t)) {
            const k = `${nx},${ny}`;
            if (!visited.has(k) && visited.size < 120) {
              visited.add(k);
              queue.push([nx, ny, d + 1]);
            }
          }
        }
      }
      return false;
    }

    // After a log/leaf is removed, drop any leaves that no longer connect to wood.
    function detachUnsupportedLeaves(cx: number, cy: number) {
      for (let dy = -8; dy <= 8; dy++) {
        for (let dx = -8; dx <= 8; dx++) {
          const lx = cx + dx;
          const ly = cy + dy;
          if (!isLeaf(getTile(world!, lx, ly))) continue;
          if (!leafSupported(lx, ly)) {
            const leafTile = getTile(world!, lx, ly);
            setTile(world!, lx, ly, Tile.Air);
            fallingLeaves.push({ x: lx * TILE_SIZE, y: ly * TILE_SIZE, vy: 0, landed: 0, tile: leafTile });
          }
        }
      }
    }

    // Find the grass directly below a chopped trunk and queue a regrowth there.
    function scheduleRegrow(tx: number, ty: number) {
      for (let gy = ty; gy < ty + 14; gy++) {
        if (getTile(world!, tx, gy) === Tile.Grass) {
          if (!treeRegrow.some((r) => r.col === tx)) {
            treeRegrow.push({ col: tx, grassRow: gy, t: 30 + Math.random() * 20 });
          }
          break;
        }
      }
    }

    function updateTreeRegrow(dt: number) {
      for (let i = treeRegrow.length - 1; i >= 0; i--) {
        treeRegrow[i].t -= dt;
        if (treeRegrow[i].t <= 0) {
          growTree(world!, treeRegrow[i].col, treeRegrow[i].grassRow);
          treeRegrow.splice(i, 1);
        }
      }
    }

    function updateFallingLeaves(dt: number) {
      for (let i = fallingLeaves.length - 1; i >= 0; i--) {
        const fl = fallingLeaves[i];
        if (fl.landed > 0) {
          fl.landed -= dt;
          if (fl.landed <= 0) {
            fallingLeaves.splice(i, 1);
            Sound.break();
            if (Math.random() < 0.3) {
              store.addItem("fiber");
              Sound.pickup();
            }
          }
          continue;
        }
        fl.vy = Math.min(MAX_FALL, fl.vy + GRAVITY * 0.6);
        const ny = fl.y + fl.vy;
        const col = Math.floor((fl.x + TILE_SIZE / 2) / TILE_SIZE);
        const rowBelow = Math.floor((ny + TILE_SIZE) / TILE_SIZE);
        if (isSolid(world!, col, rowBelow)) {
          fl.y = rowBelow * TILE_SIZE - TILE_SIZE;
          fl.landed = 0.4;
        } else {
          fl.y = ny;
        }
      }
    }

    // Spawn a single visual particle (world-space).
    function spawnParticle(
      x: number,
      y: number,
      vx: number,
      vy: number,
      life: number,
      color: string,
      size: number,
      grav = 0,
    ) {
      if (particles.length > 400) return;
      particles.push({ x, y, vx, vy, life, maxLife: life, color, size, grav });
    }

    // Spawn a radial burst of particles around a point.
    function burst(
      x: number,
      y: number,
      count: number,
      speed: number,
      color: string,
      size: number,
      life: number,
      grav = 0,
    ) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.4 + Math.random() * 0.6);
        spawnParticle(
          x,
          y,
          Math.cos(a) * s,
          Math.sin(a) * s,
          life * (0.6 + Math.random() * 0.4),
          color,
          size,
          grav,
        );
      }
    }

    function updateParticles(dt: number) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        pt.vy += pt.grav;
        pt.x += pt.vx;
        pt.y += pt.vy;
      }
    }

    function updateMob(m: Mob, dt: number) {
      const def = MOBS[m.mobId];
      const p = store.player;
      if (def.flying) {
        // Flying mobs ignore gravity: they hover with a sine bob and steer in
        // both axes toward (hostile) or away from (passive) the player, still
        // blocked by solid tiles.
        m.jumpCd += 1;
        const bob = Math.sin(m.jumpCd * 0.12) * 0.5;
        const pd = Math.hypot(p.x - m.x, p.y - m.y);
        let dx = 0;
        let dy = 0;
        if (def.passive) {
          if (pd < TILE_SIZE * 5) {
            // flee
            dx = m.x < p.x ? -1 : 1;
            dy = m.y < p.y ? -1 : 1;
          } else {
            if (m.jumpCd % 90 === 0) m.facing = Math.random() < 0.5 ? -1 : 1;
            dx = m.facing;
            dy = Math.sin(m.jumpCd * 0.05) * 0.6;
          }
        } else {
          // hostile: chase the player through the air
          dx = p.x > m.x ? 1 : -1;
          dy = p.y > m.y ? 1 : -1;
          if (pd > TILE_SIZE * 12) {
            // idle drift when far away
            dx = Math.sin(m.jumpCd * 0.04);
            dy = Math.cos(m.jumpCd * 0.03) * 0.4;
          }
        }
        m.facing = dx < 0 ? -1 : dx > 0 ? 1 : m.facing;
        const sp = def.speed * 1.8;
        m.vx = dx * sp;
        m.vy = dy * sp + bob;
        const nx = m.x + m.vx;
        if (!entityCollides(nx, m.y, TILE_SIZE * 0.8, TILE_SIZE * 0.8)) m.x = nx;
        const ny = m.y + m.vy;
        if (!entityCollides(m.x, ny, TILE_SIZE * 0.8, TILE_SIZE * 0.8)) m.y = ny;
        m.onGround = false;

        // contact with player -> combat / catch (shared logic below)
        const overlapF =
          p.x < m.x + TILE_SIZE * 0.8 &&
          p.x + PW > m.x &&
          p.y < m.y + TILE_SIZE * 0.8 &&
          p.y + PH > m.y;
        if (overlapF && combatCd <= 0) {
          if (def.passive) {
            const i = mobs.indexOf(m);
            if (i >= 0) mobs.splice(i, 1);
            store.healPlayer(5);
            store.restoreEnergy(5);
            Sound.pickup();
            burst(m.x + TILE_SIZE * 0.4, m.y + TILE_SIZE * 0.4, 10, 3, def.color, 3, 0.4);
            store.setMessage(`Caught a ${def.name}. +5 HP, +5 Energy`);
          } else {
            store.startCombat(m.mobId);
            mobs.length = 0;
          }
        }
        return;
      }
      if (def.passive) {
        // Passive animals wander and skitter away when the player gets close.
        const pd = Math.hypot(p.x - m.x, p.y - m.y);
        if (pd < TILE_SIZE * 3.5) {
          m.facing = p.x > m.x ? -1 : 1; // flee
          m.vx = m.facing * def.speed * 2.4;
        } else {
          if (m.jumpCd <= 0) {
            // re-roll a wander direction occasionally (idle pauses included)
            m.facing = Math.random() < 0.35 ? 0 : Math.random() < 0.5 ? -1 : 1;
            m.jumpCd = 50 + Math.floor(Math.random() * 70);
          }
          m.vx = m.facing * def.speed * 1.1;
        }
      } else {
        // Mobs are scared of fire: flee from a nearby torch instead of chasing the player.
        let fear = nearestTorch(m.x + TILE_SIZE * 0.4, m.y + TILE_SIZE * 0.4, 5);
        // Fire aura: the player acts like a torch while the blazing buff is active.
        if (fireBuff > 0) {
          const pd = Math.hypot(p.x - m.x, p.y - m.y);
          if (pd < fireRadius * TILE_SIZE) {
            const fd = fear ? Math.hypot(fear.x - m.x, fear.y - m.y) : Infinity;
            if (pd < fd) fear = { x: p.x, y: p.y };
          }
        }
        const dir = fear ? (m.x < fear.x ? -1 : 1) : p.x > m.x ? 1 : -1;
        m.facing = dir;
        m.vx = dir * def.speed * 2.2 * (fear ? 1.25 : 1);
      }
      // gravity
      m.vy = Math.min(MAX_FALL, m.vy + GRAVITY);
      // horizontal
      let nx = m.x + m.vx;
      if (!entityCollides(nx, m.y, TILE_SIZE * 0.8, TILE_SIZE * 0.8)) {
        m.x = nx;
      } else {
        // blocked: try to jump
        if (m.onGround && m.jumpCd <= 0) {
          m.vy = JUMP_VELOCITY * 0.85;
          m.jumpCd = 40;
        }
      }
      // vertical
      let ny = m.y + m.vy;
      if (!entityCollides(m.x, ny, TILE_SIZE * 0.8, TILE_SIZE * 0.8)) {
        m.y = ny;
        m.onGround = false;
      } else {
        if (m.vy > 0) m.onGround = true;
        m.vy = 0;
      }
      if (m.jumpCd > 0) m.jumpCd -= 1;

      // contact with player -> combat
      const px = p.x;
      const py = p.y;
      const overlap =
        px < m.x + TILE_SIZE * 0.8 &&
        px + PW > m.x &&
        py < m.y + TILE_SIZE * 0.8 &&
        py + PH > m.y;
      if (overlap && combatCd <= 0) {
        // Passive animals: caught on contact, granting a small heal. No combat.
        if (def.passive) {
          const idx = mobs.indexOf(m);
          if (idx >= 0) mobs.splice(idx, 1);
          store.healPlayer(5);
          store.restoreEnergy(5);
          Sound.pickup();
          burst(m.x + TILE_SIZE * 0.4, m.y + TILE_SIZE * 0.4, 10, 3, def.color, 3, 0.4);
          store.setMessage(`Caught a ${def.name}. +5 HP, +5 Energy`);
          return;
        }
        // Foresight freeze or post-shield immunity: walk through mobs harmlessly.
        if (freezeTime > 0 || immunityTime > 0) return;
        // Blood ward absorbs a mob contact (more charges at higher level).
        if (bloodCharges > 0 && !def.bossKind) {
          bloodCharges -= 1;
          immunityTime = bloodImmunityDur;
          m.vx = (m.x < p.x ? -1 : 1) * 8;
          Sound.ward();
          return;
        }
        // remove all mobs on the field and start combat with this one
        store.startCombat(m.mobId);
        mobs.length = 0;
      }
    }

    function step(dt: number) {
      const p = store.player;
      // advance the day/night clock and drift the clouds
      dayTime += dt;
      for (const cl of clouds) {
        cl.x += cl.vx * dt;
        if (cl.x > CLOUD_SPAN) cl.x -= CLOUD_SPAN;
      }
      // drift biome weather (positions are 0..1 fractions of the viewport, wrapped)
      const cw = canvas.width || 1;
      const ch = canvas.height || 1;
      for (const g of sandGusts) {
        g.x += (g.vx * dt) / cw;
        g.y += (g.vy * dt) / ch;
        if (g.x > 1.05) g.x -= 1.1;
        if (g.y > 1.05) g.y -= 1.1;
        else if (g.y < -0.05) g.y += 1.1;
      }
      for (const f of snowFlakes) {
        f.y += (f.vy * dt) / ch;
        f.phase += dt;
        if (f.y > 1.05) {
          f.y -= 1.1;
          f.x = Math.random();
        }
      }
      // advance the rain clock and, while raining, drift the rain + storm particles
      rainTime += dt;
      if (rainTime % RAIN_PERIOD < RAIN_DURATION) {
        for (const r of rainDrops) {
          r.y += (r.vy * dt) / ch;
          r.x += (30 * dt) / cw; // slight wind slant
          if (r.y > 1.05) {
            r.y -= 1.1;
            r.x = Math.random();
          }
          if (r.x > 1.05) r.x -= 1.1;
        }
        for (const g of stormSand) {
          g.x += (g.vx * dt) / cw;
          g.y += (g.vy * dt) / ch;
          if (g.x > 1.05) g.x -= 1.1;
          if (g.y > 1.05) g.y -= 1.1;
          else if (g.y < -0.05) g.y += 1.1;
        }
        for (const f of stormSnow) {
          f.y += (f.vy * dt) / ch;
          f.phase += dt;
          if (f.y > 1.05) {
            f.y -= 1.1;
            f.x = Math.random();
          }
        }
      }
      // input
      // tick ability timers (clamped so HUD/cooldown never go negative)
      if (abilityCd > 0) abilityCd = Math.max(0, abilityCd - dt);
      if (fireBuff > 0) fireBuff = Math.max(0, fireBuff - dt);
      if (airBuff > 0) airBuff = Math.max(0, airBuff - dt);
      if (immunityTime > 0) immunityTime = Math.max(0, immunityTime - dt);
      if (freezeTime > 0) freezeTime = Math.max(0, freezeTime - dt);
      const dashing = dashTime > 0;
      if (dashing) dashTime = Math.max(0, dashTime - dt);
      if (!dashing) dashFollow = false;

      // water glide steers toward the live cursor every tick (not a one-time snapshot)
      if (dashing && dashFollow) {
        const cam = getCamera();
        const wmx = mouse.x + cam.x;
        const wmy = effMouseY() + cam.y;
        let dx = wmx - (p.x + PW / 2);
        let dy = wmy - (p.y + PH / 2);
        const len = Math.hypot(dx, dy) || 1;
        dashVx = (dx / len) * dashSpeed;
        dashVy = (dy / len) * dashSpeed;
      }

      // screen-shake decays toward zero
      if (shake > 0) shake = Math.max(0, shake - dt * 40);

      let move = 0;
      if (keys["a"] || keys["arrowleft"]) move -= 1;
      if (keys["d"] || keys["arrowright"]) move += 1;
      p.vx = dashing ? dashVx : move * MOVE_SPEED;
      if (move !== 0) p.facing = move;

      // jump (edge-detected); air buff allows up to 3 jumps before landing
      const jump = keys["w"] || keys[" "] || keys["arrowup"];
      if (jump && !jumpHeld && !dashing) {
        if (p.onGround) {
          p.vy = JUMP_VELOCITY * gdir;
          p.onGround = false;
          jumpsUsed = 1;
          Sound.jump();
        } else if (airBuff > 0 && jumpsUsed < airMaxJumps) {
          p.vy = JUMP_VELOCITY * gdir;
          jumpsUsed += 1;
          Sound.jump();
          // white cloud puffs shooting off the feet
          const feetY = gdir > 0 ? p.y + PH : p.y;
          for (let k = 0; k < 9; k++) {
            spawnParticle(
              p.x + PW / 2 + (Math.random() - 0.5) * PW * 1.2,
              feetY,
              (Math.random() - 0.5) * 3,
              gdir * (2 + Math.random() * 3),
              0.5,
              Math.random() < 0.5 ? "#ffffff" : "#dfe9f5",
              3 + Math.random() * 2,
              0,
            );
          }
        }
      }
      jumpHeld = jump;

      if (dashing) {
        p.vy = dashVy;
      } else {
        p.vy = Math.max(-MAX_FALL, Math.min(MAX_FALL, p.vy + GRAVITY * gdir));
      }

      // horizontal move + collide
      let nx = p.x + p.vx;
      if (!collidesAt(nx, p.y)) p.x = nx;
      else {
        // step to wall
        while (!collidesAt(p.x + Math.sign(p.vx), p.y) && Math.abs(p.x - nx) > 0.5) {
          p.x += Math.sign(p.vx);
        }
        p.vx = 0;
        if (dashing) dashTime = 0;
      }
      p.x = Math.max(0, Math.min(world!.width * TILE_SIZE - PW, p.x));

      // vertical move + collide
      let ny = p.y + p.vy;
      if (!collidesAt(p.x, ny)) {
        p.y = ny;
        p.onGround = false;
      } else {
        while (!collidesAt(p.x, p.y + Math.sign(p.vy)) && Math.abs(p.y - ny) > 0.5) {
          p.y += Math.sign(p.vy);
        }
        // landed when moving in the direction gravity pulls
        if (Math.sign(p.vy) === gdir) {
          p.onGround = true;
          jumpsUsed = 0;
        }
        p.vy = 0;
        if (dashing) dashTime = 0;
      }

      // when gravity is flipped, the top of the world acts as the floor
      if (gdir < 0 && p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.onGround = true;
        jumpsUsed = 0;
      }

      // fell into the void safety
      if (p.y > world!.height * TILE_SIZE) {
        p.y = world!.spawnY * TILE_SIZE;
        p.x = world!.spawnX * TILE_SIZE;
        store.damagePlayer(20);
      }

      // mining / placing
      handleInteraction();

      // mob updates (frozen during a foresight time-freeze)
      if (freezeTime <= 0) {
        for (const m of mobs) updateMob(m, dt);
      }

      // falling leaves
      updateFallingLeaves(dt);

      // ability particles
      updateParticles(dt);

      // cutting: sweep the queued columns one at a time with a tiny delay
      if (cutQueue.length > 0) {
        cutTimer -= dt;
        while (cutTimer <= 0 && cutQueue.length > 0) {
          const col = cutQueue.shift()!;
          for (let gy = col.gyTop; gy <= col.gyBottom; gy++) {
            breakBlockAt(col.gx, gy);
          }
          // remove mobs caught in this column's tile band
          const colMinX = col.gx * TILE_SIZE;
          const colMaxX = colMinX + TILE_SIZE;
          const colMinY = col.gyTop * TILE_SIZE;
          const colMaxY = (col.gyBottom + 1) * TILE_SIZE;
          for (let i = mobs.length - 1; i >= 0; i--) {
            const m = mobs[i];
            if (
              m.x + TILE_SIZE * 0.8 > colMinX &&
              m.x < colMaxX &&
              m.y + TILE_SIZE * 0.8 > colMinY &&
              m.y < colMaxY
            ) {
              // Cutting a passive animal still grants its catch heal.
              if (MOBS[m.mobId].passive) {
                store.healPlayer(5);
                store.restoreEnergy(5);
              }
              mobs.splice(i, 1);
            }
          }
          // slash streaks at the freshly cut column
          const cx = colMinX + TILE_SIZE / 2;
          for (let k = 0; k < 4; k++) {
            spawnParticle(
              cx,
              colMinY + Math.random() * (colMaxY - colMinY),
              (Math.random() - 0.5) * 5,
              (Math.random() - 0.5) * 3,
              0.3,
              Math.random() < 0.5 ? "#ffffff" : "#d4d4dc",
              3,
              0,
            );
          }
          cutTimer += 0.035; // tiny delay between successive columns
        }
      }

      // water glide: emit a trail of droplets while skating
      if (dashTime > 0) {
        spawnParticle(
          p.x + PW / 2 + (Math.random() - 0.5) * PW,
          p.y + PH / 2 + (Math.random() - 0.5) * PH,
          -dashVx * 0.15 + (Math.random() - 0.5) * 1.2,
          -dashVy * 0.15 + (Math.random() - 0.5) * 1.2,
          0.5,
          Math.random() < 0.5 ? "#9fd8ff" : "#3a9fd9",
          3,
          0.15,
        );
      }

      // tree regrowth
      updateTreeRegrow(dt);

      // spawn
      spawnTimer += dt;
      if (spawnTimer > 2.6) {
        spawnTimer = 0;
        trySpawnMob();
      }

      // regen
      regenTimer += dt;
      if (regenTimer > 1.4) {
        regenTimer = 0;
        store.regen();
      }
      if (combatCd > 0) combatCd -= dt;
    }

    function handleInteraction() {
      const p = store.player;
      const cam = getCamera();
      const worldMx = mouse.x + cam.x;
      const worldMy = effMouseY() + cam.y;
      const tx = Math.floor(worldMx / TILE_SIZE);
      const ty = Math.floor(worldMy / TILE_SIZE);
      const pcx = (p.x + PW / 2) / TILE_SIZE;
      const pcy = (p.y + PH / 2) / TILE_SIZE;
      const dist = Math.hypot(tx + 0.5 - pcx, ty + 0.5 - pcy);
      if (dist > REACH) {
        mineProgress = 0;
        mineTarget = "";
        return;
      }

      if (mouse.down) {
        // A buried chest is broken (and looted) by mining its tile, before the
        // block underneath is mined.
        const chest = chestAt(tx, ty);
        if (chest) {
          breakChest(chest);
          mouse.down = false;
          mineProgress = 0;
          mineTarget = "";
          return;
        }
        const tile = getTile(world!, tx, ty);
        const def = TILE_DEFS[tile];
        if (def.mineable) {
          const key = `${tx},${ty}`;
          if (mineTarget !== key) {
            mineTarget = key;
            mineProgress = 0;
          }
          mineProgress += bestToolPower() * 0.12;
          if (Math.random() < 0.3) Sound.mine();
          if (mineProgress >= def.hardness) {
            setTile(world!, tx, ty, Tile.Air);
            if (def.drop) {
              store.addItem(def.drop);
              Sound.pickup();
            }
            Sound.break();
            // Removing a log/leaf may leave leaves unsupported -> they fall and decay.
            if (tile === Tile.Wood || isLeaf(tile)) detachUnsupportedLeaves(tx, ty);
            // Chopping a trunk schedules a tree to regrow on its grass below.
            if (tile === Tile.Wood) scheduleRegrow(tx, ty);
            mineProgress = 0;
            mineTarget = "";
          }
        }
      }

      if (mouse.right) {
        const hot = store.getHotbarItem();
        if (hot) {
          const def = ITEMS[hot.id];
          if (def?.placeable !== undefined) {
            const target = getTile(world!, tx, ty);
            // Torches need a solid block directly beneath them to rest on.
            const belowSolid = TILE_DEFS[getTile(world!, tx, ty + 1)]?.solid;
            const needsSupport = def.placeable === Tile.Torch;
            if (target === Tile.Air && (!needsSupport || belowSolid)) {
              // don't place inside the player
              const overlapPlayer =
                p.x < (tx + 1) * TILE_SIZE &&
                p.x + PW > tx * TILE_SIZE &&
                p.y < (ty + 1) * TILE_SIZE &&
                p.y + PH > ty * TILE_SIZE;
              const placedSolid = TILE_DEFS[def.placeable].solid;
              if (!(overlapPlayer && placedSolid)) {
                if (store.removeItem(hot.id, 1)) {
                  setTile(world!, tx, ty, def.placeable);
                  Sound.place();
                }
              }
            }
          }
        }
      }
    }

    function getCamera() {
      const p = store.player;
      let cx = p.x + PW / 2 - canvas.width / 2;
      let cy = p.y + PH / 2 - canvas.height / 2;
      cx = Math.max(0, Math.min(world!.width * TILE_SIZE - canvas.width, cx));
      cy = Math.max(0, Math.min(world!.height * TILE_SIZE - canvas.height, cy));
      return { x: cx, y: cy };
    }

    function drawTilePixel(tile: Tile, sx: number, sy: number) {
      const def = TILE_DEFS[tile];
      if (tile === Tile.Torch) {
        // Torch is not a full block: a thin handle with a flame on top.
        ctx.fillStyle = "#7a5230";
        ctx.fillRect(sx + TILE_SIZE / 2 - 2, sy + 8, 4, TILE_SIZE - 8);
        ctx.fillStyle = "#ffcf4d";
        ctx.fillRect(sx + TILE_SIZE / 2 - 4, sy + 2, 8, 8);
        ctx.fillStyle = "#ff7b2a";
        ctx.fillRect(sx + TILE_SIZE / 2 - 2, sy + 4, 4, 4);
        return;
      }
      if (tile === Tile.Cactus) {
        // Cactus is a narrow green column, not a full block.
        ctx.fillStyle = def.color;
        ctx.fillRect(sx + TILE_SIZE / 2 - 5, sy, 10, TILE_SIZE);
        ctx.fillStyle = def.shade;
        ctx.fillRect(sx + TILE_SIZE / 2 + 1, sy, 4, TILE_SIZE);
        return;
      }
      ctx.fillStyle = def.color;
      ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
      // pixel shading: darker bottom-right
      ctx.fillStyle = def.shade;
      ctx.fillRect(sx, sy + TILE_SIZE - 4, TILE_SIZE, 4);
      ctx.fillRect(sx + TILE_SIZE - 4, sy, 4, TILE_SIZE);
      // ore speckles
      if (
        tile === Tile.CoalOre ||
        tile === Tile.IronOre ||
        tile === Tile.GoldOre ||
        tile === Tile.AetherCrystal ||
        tile === Tile.DiamondOre ||
        tile === Tile.RubyOre ||
        tile === Tile.EmeraldOre ||
        tile === Tile.OnyxOre
      ) {
        ctx.fillStyle =
          tile === Tile.CoalOre
            ? "#2b2b30"
            : tile === Tile.IronOre
              ? "#e7c9ac"
              : tile === Tile.GoldOre
                ? "#fff0a0"
                : tile === Tile.AetherCrystal
                  ? "#e0b3ff"
                  : tile === Tile.DiamondOre
                    ? "#d6fbff"
                    : tile === Tile.RubyOre
                      ? "#ff8fa3"
                      : tile === Tile.EmeraldOre
                        ? "#9affc4"
                        : "#c8b8e0";
        const seeds = [
          [6, 6],
          [15, 10],
          [9, 17],
        ];
        for (const [ox, oy] of seeds) {
          ctx.fillRect(sx + ox, sy + oy, 4, 4);
        }
      }
    }

    function render() {
      const cam = getCamera();
      const p = store.player;

      // screen-shake: jitter the whole world render (UI is drawn after restore)
      ctx.save();
      if (shake > 0) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // day/night cycle: prog 0..1 over DAY_CYCLE. brightness peaks at midday
      // (prog 0.25) and bottoms out at midnight (prog 0.75), changing state every
      // 4 minutes. Dawn = prog 0, dusk = prog 0.5.
      const prog = (dayTime % DAY_CYCLE) / DAY_CYCLE;
      const brightness = (Math.cos((prog - 0.25) * Math.PI * 2) + 1) / 2;

      // sky gradient, interpolated between night and day palettes by brightness
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, lerpHex("#0a1226", "#3f86d4", brightness));
      grad.addColorStop(0.5, lerpHex("#141d39", "#6fb2e6", brightness));
      grad.addColorStop(1, lerpHex("#241e3a", "#a9d6f0", brightness));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // sun (day half) / moon (night half) arcing across the sky
      const horizon = canvas.height * 0.74;
      const amp = canvas.height * 0.52;
      const isDay = prog < 0.5;
      const arcT = isDay ? prog / 0.5 : (prog - 0.5) / 0.5;
      const bodyX = canvas.width * (0.1 + 0.8 * arcT);
      const bodyY = horizon - Math.sin(Math.PI * arcT) * amp;
      if (isDay) {
        ctx.fillStyle = "#ffe07a";
        ctx.beginPath();
        ctx.arc(bodyX, bodyY, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,224,122,0.25)";
        ctx.beginPath();
        ctx.arc(bodyX, bodyY, 34, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "#e8edf5";
        ctx.beginPath();
        ctx.arc(bodyX, bodyY, 18, 0, Math.PI * 2);
        ctx.fill();
        // crescent: punch a darker disc offset to one side
        ctx.fillStyle = lerpHex("#141d39", "#6fb2e6", brightness);
        ctx.beginPath();
        ctx.arc(bodyX + 7, bodyY - 4, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      // stars fade in as it gets dark
      const starA = Math.max(0, 1 - brightness * 1.4);
      if (starA > 0.01) {
        ctx.fillStyle = `rgba(255,255,255,${0.6 * starA})`;
        for (let i = 0; i < 40; i++) {
          const sxp = (i * 137.5 - cam.x * 0.2) % canvas.width;
          const syp = (i * 53.3) % (canvas.height * 0.5);
          ctx.fillRect(((sxp % canvas.width) + canvas.width) % canvas.width, syp, 2, 2);
        }
      }

      // drifting clouds (tinted by daylight, parallax with the camera)
      const cloudTint = lerpHex("#5a6480", "#f4f8ff", brightness);
      const cloudShade = lerpHex("#444c66", "#cfdcf0", brightness);
      const camOff = ((cam.x * 0.25) % CLOUD_SPAN + CLOUD_SPAN) % CLOUD_SPAN;
      for (const cl of clouds) {
        let sx = cl.x - camOff;
        if (sx < -300) sx += CLOUD_SPAN;
        if (sx > canvas.width + 100 || sx < -300) continue;
        const u = 8 * cl.s;
        ctx.fillStyle = cloudTint;
        ctx.fillRect(sx, cl.y + u, u * 6, u * 2);
        ctx.fillRect(sx + u, cl.y, u * 4, u * 2);
        ctx.fillRect(sx + u * 2, cl.y - u, u * 2, u);
        ctx.fillStyle = cloudShade;
        ctx.fillRect(sx, cl.y + u * 2.5, u * 6, u * 0.6);
      }

      // When gravity is flipped, render the whole world upside-down.
      if (gdir < 0) {
        ctx.save();
        ctx.translate(0, canvas.height);
        ctx.scale(1, -1);
      }

      const startCol = Math.floor(cam.x / TILE_SIZE);
      const endCol = Math.ceil((cam.x + canvas.width) / TILE_SIZE);
      const startRow = Math.floor(cam.y / TILE_SIZE);
      const endRow = Math.ceil((cam.y + canvas.height) / TILE_SIZE);

      // Underground background walls: per visible column, fill a dark cave-wall
      // backdrop from that column's surface downward so the sky is never visible
      // through dug-out air tiles below ground. Drawn before the tiles (and in the
      // same flipped space) so blocks render on top of it.
      for (let tx = startCol; tx <= endCol; tx++) {
        const col = clampCol(tx);
        const surfaceScreenY = world!.surface[col] * TILE_SIZE - cam.y;
        const topY = Math.floor(Math.max(0, surfaceScreenY));
        // If the column's surface is below the viewport, the whole column is open
        // sky — skip the cave backdrop so flying high never blacks out the sky.
        if (topY >= canvas.height) continue;
        // Size to exact pixel boundaries (next column start - this column start) so
        // columns tile gaplessly with NO 1px overdraw bleeding into adjacent sky.
        const x0 = Math.floor(tx * TILE_SIZE - cam.x);
        const x1 = Math.floor((tx + 1) * TILE_SIZE - cam.x);
        ctx.fillStyle = "#241a28";
        ctx.fillRect(x0, topY, x1 - x0, canvas.height - topY);
      }
      // Dark stone texture: tint each underground background cell a slightly
      // different dark shade (deterministic per world tile, so it scrolls with the
      // world) and sprinkle grain speckles, so the backdrop reads as rough stone
      // instead of flat black. Drawn before tiles so solid blocks cover it.
      const stoneShades = ["#241a28", "#2a2031", "#1d1623", "#2c2438", "#201a27"];
      const hash2 = (a: number, b: number) => {
        let n = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) >>> 0;
        n = (n ^ (n >>> 13)) >>> 0;
        return n;
      };
      for (let ty = startRow; ty <= endRow; ty++) {
        for (let tx = startCol; tx <= endCol; tx++) {
          const col = clampCol(tx);
          if (ty < world!.surface[col]) continue; // sky: leave alone
          const hv = hash2(tx, ty);
          // exact pixel-boundary cell (no overdraw bleeding into sky at cliff edges)
          const x0 = Math.floor(tx * TILE_SIZE - cam.x);
          const x1 = Math.floor((tx + 1) * TILE_SIZE - cam.x);
          const y0 = Math.floor(ty * TILE_SIZE - cam.y);
          const y1 = Math.floor((ty + 1) * TILE_SIZE - cam.y);
          ctx.fillStyle = stoneShades[hv % stoneShades.length];
          ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
          // grain speckle on ~1/3 of cells, clamped fully inside the cell
          if ((hv >> 8) % 3 === 0) {
            ctx.fillStyle = (hv >> 4) % 2 ? "#322940" : "#15111c";
            const px = x0 + ((hv >> 2) % Math.max(1, x1 - x0 - 2));
            const py = y0 + ((hv >> 5) % Math.max(1, y1 - y0 - 2));
            ctx.fillRect(px, py, 2, 2);
          }
        }
      }

      for (let ty = startRow; ty <= endRow; ty++) {
        for (let tx = startCol; tx <= endCol; tx++) {
          const tile = getTile(world!, tx, ty);
          if (tile === Tile.Air) continue;
          const sx = Math.floor(tx * TILE_SIZE - cam.x);
          const sy = Math.floor(ty * TILE_SIZE - cam.y);
          if (tile === Tile.Water) {
            ctx.fillStyle = "rgba(58,114,217,0.6)";
            ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
            continue;
          }
          drawTilePixel(tile, sx, sy);
        }
      }

      // mining crack overlay
      if (mineTarget && mouse.down) {
        const [mtx, mty] = mineTarget.split(",").map(Number);
        const def = TILE_DEFS[getTile(world!, mtx, mty)];
        const sx = mtx * TILE_SIZE - cam.x;
        const sy = mty * TILE_SIZE - cam.y;
        const pct = Math.min(1, mineProgress / def.hardness);
        ctx.strokeStyle = `rgba(0,0,0,${0.3 + pct * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx + 4, sy + 4);
        ctx.lineTo(sx + TILE_SIZE * pct, sy + TILE_SIZE * pct);
        ctx.moveTo(sx + TILE_SIZE - 4, sy + 4);
        ctx.lineTo(sx + TILE_SIZE - TILE_SIZE * pct, sy + TILE_SIZE * pct);
        ctx.stroke();
      }

      // falling leaves
      for (const fl of fallingLeaves) {
        const sx = Math.floor(fl.x - cam.x);
        const sy = Math.floor(fl.y - cam.y);
        const ldef = TILE_DEFS[fl.tile];
        ctx.fillStyle = ldef.color;
        ctx.fillRect(sx + 5, sy + 5, TILE_SIZE - 10, TILE_SIZE - 10);
        ctx.fillStyle = ldef.shade;
        ctx.fillRect(sx + 5, sy + TILE_SIZE - 8, TILE_SIZE - 10, 3);
      }

      // ability particles (fade out as they age)
      for (const pt of particles) {
        const a = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.fillRect(
          Math.floor(pt.x - cam.x),
          Math.floor(pt.y - cam.y),
          pt.size,
          pt.size,
        );
      }
      ctx.globalAlpha = 1;

      // villagers (static merchants standing on their house floor)
      for (const v of world!.villagers) {
        const vh = TILE_SIZE * 1.4;
        const sx = Math.floor((v.x + 0.15) * TILE_SIZE - cam.x);
        const sy = Math.floor(v.y * TILE_SIZE - vh - cam.y);
        drawVillager(sx, sy, v.kind);
      }

      // temple guardian altars (glowing while the guardian still lives)
      for (const t of world!.temples) {
        const sx = Math.floor(t.x * TILE_SIZE - cam.x);
        const sy = Math.floor(t.y * TILE_SIZE - cam.y);
        drawAltar(sx, sy, t.defeated);
      }

      // the great Void Temple altar (final boss), larger and pink-hued
      if (world!.finalTemple) {
        const f = world!.finalTemple;
        const sx = Math.floor(f.x * TILE_SIZE - cam.x);
        const sy = Math.floor(f.y * TILE_SIZE - cam.y);
        drawFinalAltar(sx, sy, f.defeated);
      }

      // buried treasure chests (only when uncovered / on-screen)
      for (const c of world!.chests) {
        const sx = Math.floor(c.x * TILE_SIZE - cam.x);
        const sy = Math.floor(c.y * TILE_SIZE - cam.y);
        if (sx < -TILE_SIZE || sx > canvas.width || sy < -TILE_SIZE || sy > canvas.height) continue;
        drawChest(sx, sy, c.biome, c.opened);
      }

      // mobs
      for (const m of mobs) {
        const def = MOBS[m.mobId];
        const sx = Math.floor(m.x - cam.x);
        const sy = Math.floor(m.y - cam.y);
        drawMob(def, sx, sy);
      }

      // player
      const psx = Math.floor(p.x - cam.x);
      const psy = Math.floor(p.y - cam.y);
      drawPlayer(psx, psy, p.facing);

      // fire aura: pulsing ring around the player while blazing
      if (fireBuff > 0) {
        const t = performance.now() / 120;
        const r = PH * 0.9 + Math.sin(t) * 3;
        ctx.strokeStyle = "rgba(255,123,42,0.7)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(psx + PW / 2, psy + PH / 2, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,207,77,0.5)";
        ctx.beginPath();
        ctx.arc(psx + PW / 2, psy + PH / 2, r - 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // blood ward / immunity bubble
      if (bloodCharges > 0 || immunityTime > 0) {
        ctx.strokeStyle = bloodCharges > 0 ? "rgba(200,40,60,0.85)" : "rgba(200,40,60,0.4)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(psx + PW / 2, psy + PH / 2, PH * 0.8, 0, Math.PI * 2);
        ctx.stroke();
      }

      // reticle on hovered tile within reach
      const worldMx = mouse.x + cam.x;
      const worldMy = effMouseY() + cam.y;
      const htx = Math.floor(worldMx / TILE_SIZE);
      const hty = Math.floor(worldMy / TILE_SIZE);
      const pcx = (p.x + PW / 2) / TILE_SIZE;
      const pcy = (p.y + PH / 2) / TILE_SIZE;
      const inReach = Math.hypot(htx + 0.5 - pcx, hty + 0.5 - pcy) <= REACH;
      ctx.strokeStyle = inReach ? "rgba(255,255,255,0.7)" : "rgba(255,80,80,0.4)";
      ctx.lineWidth = 2;
      ctx.strokeRect(htx * TILE_SIZE - cam.x, hty * TILE_SIZE - cam.y, TILE_SIZE, TILE_SIZE);

      // close the gravity-flip transform before drawing screen-space UI
      if (gdir < 0) ctx.restore();

      // close the screen-shake transform; UI below is drawn unshaken
      ctx.restore();

      // biome weather (screen-space, drawn upright so it ignores the gravity flip).
      // Each particle only renders when the biome under it matches AND it sits in
      // open sky above the surface, so weather never bleeds underground or into the
      // wrong biome (sand on the desert side of a border, snow on the icy side).
      const biomeUnder = (sxp: number, syp: number): Biome | null => {
        const wcol = Math.floor((sxp + cam.x) / TILE_SIZE);
        if (wcol < 0 || wcol >= world!.width) return null;
        const surfaceY = world!.surface[wcol] * TILE_SIZE;
        if (syp + cam.y >= surfaceY) return null; // below ground: no sky weather
        return biomeAt(wcol);
      };
      const cwR = canvas.width;
      const chR = canvas.height;
      ctx.lineWidth = 1;
      for (const g of sandGusts) {
        const sxp = g.x * cwR;
        const syp = g.y * chR;
        if (biomeUnder(sxp, syp) !== "desert") continue;
        ctx.strokeStyle = "rgba(224,196,122,0.5)";
        ctx.beginPath();
        ctx.moveTo(sxp, syp);
        ctx.lineTo(sxp - g.len, syp + g.len * 0.25);
        ctx.stroke();
      }
      for (const f of snowFlakes) {
        const sxp = f.x * cwR + Math.sin(f.phase) * f.sway;
        const syp = f.y * chR;
        if (biomeUnder(sxp, syp) !== "icy") continue;
        ctx.fillStyle = "rgba(244,250,255,0.85)";
        ctx.fillRect(Math.floor(sxp), Math.floor(syp), f.size, f.size);
      }
      // global rain, only during the rain window. Rain falls over the grassland's
      // open sky only: the desert never rains, and the icy biome keeps its own
      // constant snow instead of rain.
      if (rainTime % RAIN_PERIOD < RAIN_DURATION) {
        // extra desert sand during the storm
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(224,196,122,0.5)";
        for (const g of stormSand) {
          const sxp = g.x * cwR;
          const syp = g.y * chR;
          if (biomeUnder(sxp, syp) !== "desert") continue;
          ctx.beginPath();
          ctx.moveTo(sxp, syp);
          ctx.lineTo(sxp - g.len, syp + g.len * 0.25);
          ctx.stroke();
        }
        // extra icy snow during the storm
        ctx.fillStyle = "rgba(244,250,255,0.85)";
        for (const f of stormSnow) {
          const sxp = f.x * cwR + Math.sin(f.phase) * f.sway;
          const syp = f.y * chR;
          if (biomeUnder(sxp, syp) !== "icy") continue;
          ctx.fillRect(Math.floor(sxp), Math.floor(syp), f.size, f.size);
        }
        // grassland rain
        ctx.strokeStyle = "rgba(150,180,220,0.5)";
        for (const r of rainDrops) {
          const sxp = r.x * cwR;
          const syp = r.y * chR;
          if (biomeUnder(sxp, syp) !== "grass") continue; // grassland open sky only
          ctx.beginPath();
          ctx.moveTo(sxp, syp);
          ctx.lineTo(sxp - 2, syp + r.len);
          ctx.stroke();
        }
      }

      // night overlay: a subtle dark-blue tint so night reads as night while the
      // world stays clearly visible (the world itself is always lit).
      const nightA = Math.max(0, 1 - brightness * 1.25) * 0.4;
      if (nightA > 0.01) {
        ctx.fillStyle = `rgba(8,14,38,${nightA})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // freeze-time vignette
      if (freezeTime > 0) {
        ctx.fillStyle = "rgba(120,170,255,0.12)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // ability cooldown / status indicator (bottom-left, screen space)
      const power = store.getSnapshot().activePower;
      if (power) {
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.textBaseline = "bottom";
        const label = OVERWORLD_ABILITIES[power].name;
        const y = canvas.height - 16;
        if (abilityCd > 0) {
          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.fillText(`[G] ${label}  ${abilityCd.toFixed(1)}s`, 16, y);
        } else {
          ctx.fillStyle = "rgba(120,255,160,0.9)";
          ctx.fillText(`[G] ${label}  READY`, 16, y);
        }
      }

      // "[E] TRADE" prompt when standing near a villager (screen-space).
      if (nearVillager()) {
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillStyle = "rgba(255,209,102,0.95)";
        ctx.fillText("[E] TRADE", canvas.width / 2, canvas.height - 40);
        ctx.textAlign = "left";
      }

      // "[E] CHALLENGE THE CALAMITY" prompt at the great Void Temple altar.
      const finalAltar = nearFinalTemple();
      if (finalAltar) {
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillStyle = "rgba(255,120,220,0.97)";
        ctx.fillText("[E] CHALLENGE THE CALAMITY", canvas.width / 2, canvas.height - 40);
        ctx.textAlign = "left";
      }

      // "[E] CHALLENGE" prompt when standing near a living temple guardian.
      const challengeable = !finalAltar && nearTemple();
      if (challengeable) {
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillStyle = "rgba(200,140,255,0.95)";
        const name = MOBS[challengeable.bossId]?.name ?? "GUARDIAN";
        ctx.fillText(`[E] CHALLENGE ${name.toUpperCase()}`, canvas.width / 2, canvas.height - 40);
        ctx.textAlign = "left";
      }
    }

    // The altar idol that marks each temple guardian. Dim and broken once slain.
    function drawAltar(sx: number, sy: number, defeated: boolean) {
      const t = TILE_SIZE;
      // stone pedestal
      ctx.fillStyle = "#2a2336";
      ctx.fillRect(sx + 2, sy - 6, t - 4, 6);
      ctx.fillStyle = "#3a2f4a";
      ctx.fillRect(sx, sy, t, 4);
      if (defeated) {
        // shattered, dark orb
        ctx.fillStyle = "#23202a";
        ctx.fillRect(sx + 6, sy - 16, t - 12, 10);
        return;
      }
      // floating, pulsing power orb
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 220);
      const oy = sy - 20 - Math.round(pulse * 3);
      ctx.fillStyle = "rgba(190,120,255,0.35)";
      ctx.fillRect(sx + 3, oy - 3, t - 6, t - 6);
      ctx.fillStyle = "#c88bff";
      ctx.fillRect(sx + 6, oy, t - 12, t - 12);
      ctx.fillStyle = "#f0d6ff";
      ctx.fillRect(sx + 9, oy + 2, 4, 4);
    }

    // The grand altar of the great Void Temple where the final boss is summoned.
    function drawFinalAltar(sx: number, sy: number, defeated: boolean) {
      const t = TILE_SIZE;
      // wide stone pedestal
      ctx.fillStyle = "#241526";
      ctx.fillRect(sx - 6, sy - 8, t + 12, 8);
      ctx.fillStyle = "#3a1d3a";
      ctx.fillRect(sx - 8, sy, t + 16, 5);
      if (defeated) {
        ctx.fillStyle = "#1a121d";
        ctx.fillRect(sx - 2, sy - 22, t + 4, 14);
        return;
      }
      // large floating, pulsing calamity orb
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 180);
      const oy = sy - 30 - Math.round(pulse * 5);
      ctx.fillStyle = "rgba(255,90,208,0.30)";
      ctx.fillRect(sx - 6, oy - 6, t + 12, t + 12);
      ctx.fillStyle = "rgba(255,90,208,0.55)";
      ctx.fillRect(sx - 2, oy - 2, t + 4, t + 4);
      ctx.fillStyle = "#ff5ad0";
      ctx.fillRect(sx + 2, oy + 2, t - 4, t - 4);
      ctx.fillStyle = "#ffd6f4";
      ctx.fillRect(sx + 6, oy + 5, 5, 5);
    }

    function nearVillager(): boolean {
      if (!world!.villagers.length) return false;
      const p = store.player;
      const pcx = (p.x + PW / 2) / TILE_SIZE;
      const pcy = (p.y + PH / 2) / TILE_SIZE;
      for (const v of world!.villagers) {
        if (Math.hypot(v.x + 0.5 - pcx, v.y - 0.5 - pcy) <= 3) return true;
      }
      return false;
    }

    function drawPlayer(sx: number, sy: number, facing: number) {
      const power = store.getSnapshot().activePower;
      const accent = power ? require_color(power) : "#ffe066";
      // body
      ctx.fillStyle = "#2b2f45";
      ctx.fillRect(sx, sy + 6, PW, PH - 6);
      // head
      ctx.fillStyle = "#e8c39e";
      ctx.fillRect(sx + 1, sy, PW - 2, 8);
      // hair tuft on top of the head (helps read the flip)
      ctx.fillStyle = "#3a2a1a";
      ctx.fillRect(sx + 1, sy, PW - 2, 3);
      // cloak accent
      ctx.fillStyle = accent;
      ctx.fillRect(sx, sy + 6, PW, 4);
      ctx.fillRect(sx, sy + PH - 6, PW, 4);
      // feet / boots at the bottom (helps read the flip)
      ctx.fillStyle = "#15151c";
      ctx.fillRect(sx, sy + PH - 3, PW * 0.45, 3);
      ctx.fillRect(sx + PW - PW * 0.45, sy + PH - 3, PW * 0.45, 3);
      // eyes
      ctx.fillStyle = "#1a1a22";
      if (facing >= 0) {
        ctx.fillRect(sx + PW - 6, sy + 3, 2, 2);
      } else {
        ctx.fillRect(sx + 3, sy + 3, 2, 2);
      }
    }

    // The closest living temple guardian within reach (~3 tiles), or null.
    function nearTemple() {
      if (!world!.temples.length) return null;
      const p = store.player;
      const pcx = (p.x + PW / 2) / TILE_SIZE;
      const pcy = (p.y + PH / 2) / TILE_SIZE;
      for (const t of world!.temples) {
        if (t.defeated) continue;
        if (Math.hypot(t.x + 0.5 - pcx, t.y - 0.5 - pcy) <= 3) return t;
      }
      return null;
    }

    // Start the boss fight if a living guardian's altar is within reach.
    function tryChallengeTemple(): boolean {
      if (store.getSnapshot().screen !== "overworld") return false;
      const t = nearTemple();
      if (!t) return false;
      mobs.length = 0;
      store.startCombat(t.bossId, t);
      return true;
    }

    // The unopened chest buried at tile (tx,ty), or null.
    function chestAt(tx: number, ty: number) {
      for (const c of world!.chests) {
        if (!c.opened && c.x === tx && c.y === ty) return c;
      }
      return null;
    }

    // Break a buried chest by mining it: loot drops straight into the inventory,
    // with a little gold sparkle burst.
    function breakChest(c: { x: number; y: number; opened: boolean }): void {
      const granted = store.openChest(c as Chest);
      if (!granted.length) return;
      const cx = c.x * TILE_SIZE + TILE_SIZE / 2;
      const cy = c.y * TILE_SIZE - 2;
      burst(cx, cy, 18, 90, "#ffe066", 3, 0.7, 140);
      burst(cx, cy, 10, 60, "#fff6c2", 2, 0.6, 120);
      Sound.break();
    }

    // The great Void Temple altar if it is alive and within reach (~3 tiles).
    function nearFinalTemple() {
      const f = world!.finalTemple;
      if (!f || f.defeated) return null;
      const p = store.player;
      const pcx = (p.x + PW / 2) / TILE_SIZE;
      const pcy = (p.y + PH / 2) / TILE_SIZE;
      if (Math.hypot(f.x + 0.5 - pcx, f.y - 0.5 - pcy) <= 3) return f;
      return null;
    }

    // Start the final boss fight if standing at the Void Temple altar.
    function tryChallengeFinal(): boolean {
      if (store.getSnapshot().screen !== "overworld") return false;
      const f = nearFinalTemple();
      if (!f) return false;
      mobs.length = 0;
      store.startCombat(f.bossId, f);
      return true;
    }

    // A buried wooden chest. Biome tints the metal band; opened ones sit ajar.
    function drawChest(sx: number, sy: number, biome: string, opened: boolean) {
      const t = TILE_SIZE;
      const band =
        biome === "desert" ? "#d9b13b" : biome === "icy" ? "#7fe9ff" : "#4dff9e";
      const bx = sx + 2;
      const by = sy - t + 4;
      const bw = t - 4;
      const bh = t - 4;
      // chest body
      ctx.fillStyle = "#6e4a28";
      ctx.fillRect(bx, by + bh * 0.42, bw, bh * 0.58);
      ctx.fillStyle = "#4f351c";
      ctx.fillRect(bx, by + bh - 3, bw, 3);
      if (opened) {
        // lid flipped up and back; dark, empty interior
        ctx.fillStyle = "#2a1d10";
        ctx.fillRect(bx + 1, by + bh * 0.42, bw - 2, bh * 0.3);
        ctx.fillStyle = "#7a5230";
        ctx.fillRect(bx, by - 1, bw, bh * 0.28);
      } else {
        // rounded lid
        ctx.fillStyle = "#7a5230";
        ctx.fillRect(bx, by + bh * 0.18, bw, bh * 0.3);
        ctx.fillStyle = "#583a20";
        ctx.fillRect(bx, by + bh * 0.18, bw, 2);
      }
      // metal bands + lock, biome-tinted
      ctx.fillStyle = band;
      ctx.fillRect(bx + bw / 2 - 2, by + bh * 0.18, 4, bh * 0.82);
      if (!opened) {
        ctx.fillRect(bx + bw / 2 - 3, by + bh * 0.42, 6, 5);
      }
    }

    // Open the shop if a villager is within reach (~3 tiles).
    function tryOpenShop() {
      if (!world!.villagers.length) return;
      const p = store.player;
      const pcx = (p.x + PW / 2) / TILE_SIZE;
      const pcy = (p.y + PH / 2) / TILE_SIZE;
      for (const v of world!.villagers) {
        if (Math.hypot(v.x + 0.5 - pcx, v.y - 0.5 - pcy) <= 3) {
          store.openShop(v.stock);
          return;
        }
      }
    }

    function drawVillager(sx: number, sy: number, kind: number) {
      // sx,sy = top-left of the villager's body box (~1 tile wide, ~1.4 tall)
      const w = TILE_SIZE * 0.7;
      const h = TILE_SIZE * 1.4;
      const robes = ["#7a5230", "#4a5a8c", "#5a6a4a"];
      // robe / body
      ctx.fillStyle = robes[kind % robes.length];
      ctx.fillRect(sx, sy + 7, w, h - 7);
      // arms folded across robe
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(sx, sy + h * 0.55, w, 4);
      // head
      ctx.fillStyle = "#caa07a";
      ctx.fillRect(sx + 1, sy, w - 2, 9);
      // brow
      ctx.fillStyle = "#8a6a4a";
      ctx.fillRect(sx + 1, sy, w - 2, 2);
      // big villager nose
      ctx.fillStyle = "#b07a55";
      ctx.fillRect(sx + w / 2 - 2, sy + 4, 4, 5);
      // eyes
      ctx.fillStyle = "#15151c";
      ctx.fillRect(sx + 2, sy + 4, 2, 2);
      ctx.fillRect(sx + w - 4, sy + 4, 2, 2);
    }

    function drawMob(def: MobDef, sx: number, sy: number) {
      const size = TILE_SIZE * 0.8;
      const r = (dx: number, dy: number, w: number, h: number, c: string) => {
        ctx.fillStyle = c;
        ctx.fillRect(sx + dx, sy + dy, w, h);
      };
      const eye = "#101018";
      const sprite = def.sprite ?? def.id;
      switch (sprite) {
        case "slime": {
          r(2, 5, size - 4, size - 5, def.color);
          r(4, 3, size - 8, 3, def.color);
          r(0, size - 4, size, 4, "rgba(0,0,0,0.25)");
          r(4, 9, 3, 3, eye);
          r(size - 7, 9, 3, 3, eye);
          break;
        }
        case "scorpion": {
          r(3, 8, size - 9, 5, def.color); // body
          r(1, 9, 3, 3, def.color); // left claw
          r(size - 8, 9, 3, 3, def.color); // right claw
          r(size - 6, 8, 4, 2, def.color); // tail base
          r(size - 4, 4, 2, 5, def.color); // tail up
          r(size - 5, 2, 3, 2, "#8a1f1f"); // stinger
          r(4, 8, 2, 2, eye);
          r(3, size - 3, 2, 3, def.color); // legs
          r(size - 9, size - 3, 2, 3, def.color);
          break;
        }
        case "iceWolf": {
          r(3, 7, size - 7, size - 10, def.color); // body
          r(size - 8, 4, 6, 5, def.color); // head
          r(size - 8, 2, 2, 3, def.color); // ear
          r(size - 4, 2, 2, 3, def.color); // ear
          r(size - 3, 7, 3, 2, def.color); // snout
          r(size - 6, 6, 2, 2, "#3a6a8c"); // eye
          r(2, 6, 3, 3, "#eaf6fb"); // frosty tail
          r(4, size - 3, 2, 3, def.color); // legs
          r(size - 9, size - 3, 2, 3, def.color);
          break;
        }
        case "chicken": {
          r(5, 5, size - 9, size - 8, def.color); // body
          r(7, 1, 6, 6, def.color); // head
          r(7, 0, 4, 2, "#e23b3b"); // comb
          r(13, 3, 3, 2, "#e6a52e"); // beak
          r(9, 3, 2, 2, eye);
          r(6, size - 3, 2, 3, "#e6a52e"); // legs
          r(11, size - 3, 2, 3, "#e6a52e");
          break;
        }
        case "pig": {
          r(2, 6, size - 4, size - 8, def.color); // body
          r(1, 4, 4, 3, "#e58aa0"); // ear
          r(size - 5, 4, 4, 3, "#e58aa0");
          r(size - 8, 8, 6, 5, "#e58aa0"); // snout
          r(size - 6, 9, 2, 2, "#9a4a5c"); // nostril
          r(5, 8, 2, 2, eye);
          r(3, size - 3, 2, 3, "#d98498"); // legs
          r(size - 6, size - 3, 2, 3, "#d98498");
          break;
        }
        case "cow": {
          r(2, 6, size - 4, size - 8, def.color); // body
          r(2, 7, 5, 4, "#2a2a2a"); // patch
          r(size - 8, 9, 5, 4, "#2a2a2a"); // patch
          r(1, 3, 3, 3, "#e6e6e6"); // horn
          r(size - 4, 3, 3, 3, "#e6e6e6");
          r(size - 8, 8, 6, 5, "#f2b8c6"); // snout
          r(5, 8, 2, 2, eye);
          r(3, size - 3, 2, 3, "#bdbdbd");
          r(size - 6, size - 3, 2, 3, "#bdbdbd");
          break;
        }
        case "bird": {
          r(5, 5, size - 9, size - 11, def.color); // body
          r(8, 2, 5, 4, def.color); // head
          r(13, 4, 3, 2, "#e6a52e"); // beak
          r(10, 3, 2, 2, eye);
          r(2, 7, 4, 3, "#3a7fb0"); // wing
          r(7, size - 4, 4, 3, "#2f6a96"); // tail
          break;
        }
        case "bat": {
          r(6, 5, size - 12, size - 9, def.color); // body
          r(0, 4, 6, 6, def.color); // left wing
          r(size - 6, 4, 6, 6, def.color); // right wing
          r(7, 2, 2, 3, def.color); // ear
          r(size - 9, 2, 2, 3, def.color);
          r(7, 8, 2, 2, "#ffd24d");
          r(size - 9, 8, 2, 2, "#ffd24d");
          break;
        }
        case "golem": {
          r(2, 2, size - 4, size - 2, def.color); // bulky body
          r(0, 6, 3, 7, def.color); // arms
          r(size - 3, 6, 3, 7, def.color);
          r(3, 5, size - 6, 2, "rgba(0,0,0,0.3)"); // crack
          r(8, 11, 3, 4, "rgba(0,0,0,0.25)");
          r(5, 6, 3, 3, "#ffce54");
          r(size - 8, 6, 3, 3, "#ffce54");
          break;
        }
        case "wraith": {
          r(3, 2, size - 6, size - 6, def.color); // floating shroud
          r(2, size - 6, 4, 4, def.color); // tattered tails
          r(size / 2 - 2, size - 6, 4, 5, def.color);
          r(size - 6, size - 6, 4, 4, def.color);
          r(5, 6, 3, 4, "#1a0a26");
          r(size - 8, 6, 3, 4, "#1a0a26");
          break;
        }
        case "warden": {
          r(4, 1, size - 8, size - 1, def.color); // tall figure
          r(2, 4, 3, 9, def.color); // arms
          r(size - 5, 4, 3, 9, def.color);
          r(5, 6, 3, 2, "#fff2c4"); // glowing eyes
          r(size - 8, 6, 3, 2, "#fff2c4");
          r(6, 10, size - 12, 2, "#ffb347");
          break;
        }
        case "zombie": {
          r(4, 4, size - 8, size - 5, def.color); // body
          r(4, 0, size - 8, 5, "#7aad57"); // head
          r(0, 5, 4, 3, "#5a8a3e"); // outstretched arms
          r(size - 4, 5, 4, 3, "#5a8a3e");
          r(6, 2, 2, 2, "#1a2a10");
          r(size - 8, 2, 2, 2, "#1a2a10");
          r(7, 9, size - 14, 2, "rgba(0,0,0,0.3)"); // stitch
          break;
        }
        case "skeleton": {
          r(5, 0, size - 10, 6, def.color); // skull
          r(6, 2, 2, 2, eye); // sockets
          r(size - 8, 2, 2, 2, eye);
          r(7, 6, size - 14, size - 8, def.color); // spine
          r(3, 7, size - 6, 2, def.color); // ribs
          r(3, 10, size - 6, 2, def.color);
          r(3, 13, size - 6, 2, def.color);
          break;
        }
        case "werewolf": {
          r(3, 5, size - 6, size - 6, def.color); // body
          r(5, 1, size - 10, 6, def.color); // head
          r(4, 0, 3, 4, def.color); // ears
          r(size - 7, 0, 3, 4, def.color);
          r(6, 3, 2, 2, "#ffd24d");
          r(size - 8, 3, 2, 2, "#ffd24d");
          r(8, 5, 3, 2, "#e8e8e8"); // snout/teeth
          r(2, size - 3, 2, 3, "#e8e8e8"); // claws
          r(size - 4, size - 3, 2, 3, "#e8e8e8");
          break;
        }
        case "nosferatu": {
          r(3, 4, size - 6, size - 4, def.color); // cloak
          r(5, 0, size - 10, 6, "#e8d8d2"); // pale face
          r(6, 2, 2, 2, "#c4263a"); // red eyes
          r(size - 8, 2, 2, 2, "#c4263a");
          r(6, 5, 2, 2, "#ffffff"); // fangs
          r(size - 8, 5, 2, 2, "#ffffff");
          r(3, 4, 3, 4, "#3a0f18"); // collar wings
          r(size - 6, 4, 3, 4, "#3a0f18");
          break;
        }
        default: {
          r(2, 2, size - 4, size - 2, def.color);
          r(0, size - 4, size, 4, "rgba(0,0,0,0.25)");
          r(4, 6, 3, 3, eye);
          r(size - 7, 6, 3, 3, eye);
        }
      }
    }

    function require_color(power: string): string {
      const map: Record<string, string> = {
        earth: "#9a6a3c",
        fire: "#ff5a36",
        water: "#3a9fd9",
        air: "#bfe3ff",
        gravity: "#7d4fff",
        cutting: "#d4d4dc",
        blood: "#c4263a",
        foresight: "#ffe066",
      };
      return map[power] ?? "#ffe066";
    }

    function loop(now: number) {
      if (store.getSnapshot().screen !== "overworld") {
        // Cancel any in-flight overworld effects so queued destructive actions
        // (e.g. a cutting sweep) don't resume and mutate the world after combat.
        if (cutQueue.length > 0) {
          cutQueue = [];
          cutTimer = 0;
        }
        dashTime = 0;
        dashFollow = false;
        shake = 0;
        raf = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      step(dt);
      render();
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("contextmenu", onContext);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

  return <canvas ref={canvasRef} className="block w-full h-full cursor-crosshair" />;
}
