import { useCallback, useEffect, useRef, useState } from "react";
import { store, useGame } from "../game/store";
import { MOBS } from "../game/items";
import { ITEMS } from "../game/items";
import {
  POWERS,
  powerScale,
  unlockedAbilities,
  type PowerAbility,
  type PowerId,
} from "../game/powers";
import { Sound } from "../game/sound";
import { PIXEL_FONT } from "../game/constants";

type Phase = "menu" | "fight" | "ability" | "item" | "enemyTurn" | "won";

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  dmg?: number; // overrides mob.attack for this bullet
  burn?: boolean; // inferno: applies a burn stack on hit
  heal?: boolean; // vampire: heals the boss on hit
}

interface WaterZone {
  x: number;
  y: number;
  w: number;
  h: number;
  t: number;
}

const BOX_W = 360;
const BOX_H = 220;

export default function Combat() {
  const snap = useGame();
  const mobId = store.pendingMob ?? "slime";
  const mob = MOBS[mobId];

  const [phase, setPhase] = useState<Phase>("menu");
  const [enemyHp, setEnemyHp] = useState(mob.maxHp);
  const [log, setLog] = useState(mob.taunt);
  const [shake, setShake] = useState(false);
  const [menuIndex, setMenuIndex] = useState(0);

  const defenseMultRef = useRef(1);
  const enemyHpRef = useRef(mob.maxHp);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lockRef = useRef(false);
  const wonRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  // Final boss ("calamity") two-phase state: first a "rain" of minions that the
  // player must cut down, then the boss duel itself.
  const CAL_MINIONS = 6;
  const calPhaseRef = useRef<"rain" | "boss">("rain");
  const minionsRef = useRef(CAL_MINIONS);
  const [calMinions, setCalMinions] = useState(CAL_MINIONS);
  const isCalamityRain = useCallback(
    () => mob.bossKind === "calamity" && calPhaseRef.current === "rain",
    [mob.bossKind],
  );

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  // Timing-attack state
  const [marker, setMarker] = useState(0);
  const markerRef = useRef(0);
  const markerDir = useRef(1);
  const timingRaf = useRef(0);

  useEffect(() => {
    enemyHpRef.current = enemyHp;
  }, [enemyHp]);

  const dealDamageToEnemy = useCallback(
    (amount: number) => {
      const newHp = Math.max(0, enemyHpRef.current - amount);
      enemyHpRef.current = newHp;
      setEnemyHp(newHp);
      Sound.hit();
      setShake(true);
      schedule(() => setShake(false), 150);
      return newHp;
    },
    [schedule],
  );

  const finishWin = useCallback(() => {
    wonRef.current = true;
    setPhase("won");
    setLog(`${mob.name} is defeated!`);
    schedule(() => store.endCombat(true, mobId), 1100);
  }, [mob.name, mobId, schedule]);

  // The Genie boss has a 50% chance to phase out of any player attack; the
  // Calamity does the same once its horde is cleared (boss phase).
  const enemyDodges = useCallback(() => {
    const dodgy =
      mob.bossKind === "genie" ||
      (mob.bossKind === "calamity" && calPhaseRef.current === "boss");
    if (dodgy && Math.random() < 0.5) {
      setLog(
        mob.bossKind === "calamity"
          ? "The Calamity flickers aside — you miss!"
          : "The Genie phases away — you miss!",
      );
      Sound.hurt();
      return true;
    }
    return false;
  }, [mob.bossKind]);

  // During the Calamity's rain phase, a player attack cuts down one minion of
  // the horde instead of damaging the (still-invulnerable) boss.
  const handleRainHit = useCallback(() => {
    const left = Math.max(0, minionsRef.current - 1);
    minionsRef.current = left;
    setCalMinions(left);
    Sound.hit();
    setShake(true);
    schedule(() => setShake(false), 150);
    if (left <= 0) {
      calPhaseRef.current = "boss";
      setLog("The horde falls! The Calamity itself descends to fight!");
    } else {
      setLog(`Minion struck down — ${left} of the horde remain.`);
    }
    schedule(() => beginEnemyTurn(), 800);
  }, [schedule]);

  // ---------- TIMING ATTACK ----------
  const startFight = useCallback(() => {
    if (lockRef.current) return;
    setPhase("fight");
    markerRef.current = 0;
    markerDir.current = 1;
    setLog("Strike when the marker hits the center!");
    const tick = () => {
      markerRef.current += markerDir.current * 0.022;
      if (markerRef.current >= 1) {
        markerRef.current = 1;
        markerDir.current = -1;
      } else if (markerRef.current <= 0) {
        markerRef.current = 0;
        markerDir.current = 1;
      }
      setMarker(markerRef.current);
      timingRaf.current = requestAnimationFrame(tick);
    };
    timingRaf.current = requestAnimationFrame(tick);
  }, []);

  const resolveFight = useCallback(() => {
    if (lockRef.current) return;
    lockRef.current = true;
    cancelAnimationFrame(timingRaf.current);
    if (isCalamityRain()) {
      handleRainHit();
      return;
    }
    if (enemyDodges()) {
      schedule(() => beginEnemyTurn(), 700);
      return;
    }
    const accuracy = 1 - Math.abs(markerRef.current - 0.5) * 2; // 0..1
    const crit = accuracy > 0.9;
    const base = store.getAttack();
    const dmg = Math.max(1, Math.round(base * (0.6 + accuracy * 1.4) * (crit ? 1.6 : 1)));
    const hp = dealDamageToEnemy(dmg);
    setLog(crit ? `CRITICAL HIT! ${dmg} damage!` : `You strike for ${dmg} damage.`);
    if (hp <= 0) {
      finishWin();
    } else {
      schedule(() => beginEnemyTurn(), 700);
    }
  }, [dealDamageToEnemy, enemyDodges, finishWin, schedule]);

  // ---------- ABILITIES ----------
  const useAbility = useCallback(
    (powerId: PowerId, ability: PowerAbility) => {
      if (lockRef.current) return;
      const level = store.getPowerLevel(powerId);
      // Crimson Pact / blood utility: spend HP to gain energy
      if (ability.kind === "utility" && ability.name === "Crimson Pact") {
        lockRef.current = true;
        store.setStats({ hp: Math.max(1, snap.stats.hp - 12) });
        store.restoreEnergy(30);
        Sound.cast();
        setLog("You spend blood to restore energy.");
        schedule(() => beginEnemyTurn(), 700);
        return;
      }
      if (ability.kind === "utility" && ability.name === "Updraft") {
        lockRef.current = true;
        store.restoreEnergy(20);
        Sound.cast();
        setLog("The breeze restores your energy.");
        schedule(() => beginEnemyTurn(), 700);
        return;
      }
      if (snap.stats.energy < ability.energyCost) {
        setLog("Not enough energy!");
        Sound.hurt();
        return;
      }
      lockRef.current = true;
      store.spendEnergy(ability.energyCost);
      Sound.cast();
      const scale = powerScale(level);

      if (ability.kind === "attack") {
        if (isCalamityRain()) {
          handleRainHit();
          return;
        }
        if (enemyDodges()) {
          schedule(() => beginEnemyTurn(), 700);
          return;
        }
        const powerBonus = store.getPowerBonus(powerId);
        const dmg = Math.round((ability.damage + store.getAttack() * 0.5 + powerBonus) * scale);
        const hp = dealDamageToEnemy(dmg);
        // blood siphon-style lifesteal
        if (powerId === "blood") store.healPlayer(Math.round(dmg * 0.3));
        setLog(`${ability.name} hits for ${dmg}!`);
        if (hp <= 0) {
          finishWin();
          return;
        }
      } else if (ability.kind === "heal") {
        const amt = Math.round(ability.damage * scale);
        store.healPlayer(amt);
        setLog(`${ability.name} restores ${amt} HP.`);
      } else if (ability.kind === "defense") {
        defenseMultRef.current = Math.max(0.25, 0.6 - (level - 1) * 0.08);
        setLog(`${ability.name} braces you against the next attack.`);
      }
      schedule(() => beginEnemyTurn(), 700);
    },
    [snap.stats, dealDamageToEnemy, enemyDodges, finishWin, schedule],
  );

  // ---------- ITEMS ----------
  const useItem = useCallback(
    (id: string) => {
      if (lockRef.current) return;
      const def = ITEMS[id];
      if (!def) return;
      if (!store.removeItem(id, 1)) return;
      lockRef.current = true;
      if (def.healHp) store.healPlayer(def.healHp);
      if (def.healEnergy) store.restoreEnergy(def.healEnergy);
      Sound.confirm();
      setLog(`Used ${def.name}.`);
      schedule(() => beginEnemyTurn(), 700);
    },
    [schedule],
  );

  // ---------- FLEE ----------
  const tryFlee = useCallback(() => {
    if (lockRef.current) return;
    const fsight = store.getPowerLevel("foresight");
    const chance = 0.45 + fsight * 0.07;
    if (Math.random() < chance) {
      Sound.confirm();
      store.fleeCombat();
    } else {
      lockRef.current = true;
      setLog("Couldn't escape!");
      Sound.hurt();
      schedule(() => beginEnemyTurn(), 600);
    }
  }, [schedule]);

  // ---------- ENEMY TURN (bullet hell) ----------
  const beginEnemyTurn = useCallback(() => {
    if (wonRef.current || store.getSnapshot().screen !== "combat") return;
    setPhase("enemyTurn");
    setLog(`${mob.name} attacks!`);
  }, [mob.name]);

  useEffect(() => {
    if (phase !== "enemyTurn") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;

    const keys: Record<string, boolean> = {};
    const kd = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = true;
      if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(e.key.toLowerCase()))
        e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => (keys[e.key.toLowerCase()] = false);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);

    const soul = { x: BOX_W / 2, y: BOX_H / 2, r: 6 };
    const bullets: Bullet[] = [];
    let invuln = 0;
    let elapsed = 0;
    const difficulty = 1 + Object.keys(MOBS).indexOf(mobId) * 0.25;
    const duration = 4.6 + difficulty * 0.6;
    let spawnAcc = 0;
    let spiralAngle = 0;
    const patterns = mob.attackPatterns;
    const bossKind = mob.bossKind;
    let last = performance.now();
    let raf = 0;
    let finished = false;

    // ---- boss-specific state (reset each enemy turn) ----
    const waterZones: WaterZone[] = []; // hydro damage puddles
    let zoneAcc = 0;
    let burnStacks = 0; // inferno: slows + DoT
    let burnTick = 0;
    let waterTick = 0;
    // gravity wall-slam cycle
    let slamTimer = 0;
    let slamWarn = 0;
    let slamActive = 0;
    let slamDir: "left" | "right" | "up" | "down" = "down";
    // titan: a safe circle the player must stand in before the quake fires
    let quakeTimer = 0;
    let quakeWarn = 0;
    let safeX = BOX_W / 2;
    let safeY = BOX_H / 2;
    const safeR = 46;
    // lich: control-inversion curse windows
    let curseTimer = 0;
    let curseActive = 0;
    // leviathan: rotating wind drift + telegraphed lightning columns
    let windAngle = Math.random() * Math.PI * 2;
    let boltTimer = 0;
    let boltWarn = 0;
    let boltActive = 0;
    let boltX = BOX_W / 2;
    // eclipse: a roaming gravity well + a shrinking arena
    let wellT = 0;
    let wellX = BOX_W / 2;
    let wellY = BOX_H / 2;
    const bossDuration = bossKind ? 8 : duration;

    // ---- Calamity (final boss) two-phase setup ----
    // In "rain" the boss hovers up top and rains minion bullets. In "boss" it
    // unleashes 3 random NON-projectile mechanics (chosen fresh each turn).
    const calRain = bossKind === "calamity" && calPhaseRef.current === "rain";
    const calBoss = bossKind === "calamity" && calPhaseRef.current === "boss";
    const calMechs: string[] = [];
    if (calBoss) {
      const pool = ["water", "quake", "curse", "wind", "slamcrush"];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      calMechs.push(...pool.slice(0, 3));
    }
    let calBossX = BOX_W / 2;
    // Whether a given base-boss mechanic is active this turn (its own boss, OR
    // the Calamity rolled it as one of this turn's three).
    const mechOn = (kind: string): boolean => {
      if (bossKind === kind) return true;
      if (!calBoss) return false;
      if (kind === "hydro") return calMechs.includes("water");
      if (kind === "titan") return calMechs.includes("quake");
      if (kind === "lich") return calMechs.includes("curse");
      if (kind === "leviathan") return calMechs.includes("wind");
      if (kind === "gravity" || kind === "eclipse") return calMechs.includes("slamcrush");
      return false;
    };

    // Apply a hit to the soul from a non-projectile hazard (respects i-frames).
    function hitSoul(dmg: number) {
      if (invuln > 0) return;
      invuln = 0.7;
      store.damagePlayer(Math.max(1, Math.round(dmg * defenseMultRef.current)));
      Sound.hurt();
      if (store.getSnapshot().screen === "dead") finished = true;
    }

    function spawnPattern(dt: number) {
      spawnAcc += dt;
      const rate = 0.22 / difficulty;
      if (spawnAcc < rate) return;
      spawnAcc = 0;
      const p = patterns[Math.floor((elapsed / 1.6) % patterns.length)];
      const speed = 70 + difficulty * 26;
      if (p === "rain" || p === "slam") {
        const x = Math.random() * BOX_W;
        bullets.push({ x, y: -8, vx: 0, vy: speed, r: p === "slam" ? 9 : 5, color: mob.color });
      } else if (p === "bounce") {
        bullets.push({
          x: Math.random() * BOX_W,
          y: 0,
          vx: (Math.random() - 0.5) * speed,
          vy: speed * 0.7,
          r: 5,
          color: "#ffffff",
        });
      } else if (p === "swoop") {
        const fromLeft = Math.random() < 0.5;
        bullets.push({
          x: fromLeft ? -8 : BOX_W + 8,
          y: Math.random() * BOX_H,
          vx: fromLeft ? speed : -speed,
          vy: 0,
          r: 5,
          color: mob.color,
        });
      } else if (p === "spiral") {
        spiralAngle += 0.5;
        for (let k = 0; k < 3; k++) {
          const a = spiralAngle + (k * Math.PI * 2) / 3;
          bullets.push({
            x: BOX_W / 2,
            y: BOX_H / 2,
            vx: Math.cos(a) * speed * 0.8,
            vy: Math.sin(a) * speed * 0.8,
            r: 5,
            color: "#ffd166",
          });
        }
      } else if (p === "wall") {
        // a horizontal line with a gap, descending
        const gap = 60 + Math.random() * 80;
        const gapX = Math.random() * (BOX_W - gap);
        for (let x = 0; x < BOX_W; x += 16) {
          if (x > gapX && x < gapX + gap) continue;
          bullets.push({ x, y: -6, vx: 0, vy: speed * 0.6, r: 6, color: "#9a7ad9" });
        }
      } else if (p === "homing") {
        const ex = Math.random() < 0.5 ? 0 : BOX_W;
        const ey = Math.random() * BOX_H;
        const ang = Math.atan2(soul.y - ey, soul.x - ex);
        bullets.push({
          x: ex,
          y: ey,
          vx: Math.cos(ang) * speed * 0.55,
          vy: Math.sin(ang) * speed * 0.55,
          r: 6,
          color: "#ff6a3a",
        });
      }
    }

    // Each elemental boss has a signature bullet behaviour.
    function spawnBoss(dt: number) {
      spawnAcc += dt;
      const A = mob.attack;
      switch (bossKind) {
        case "demon": {
          // slow, heavy slams plus side sweeps
          if (spawnAcc < 0.5) return;
          spawnAcc = 0;
          bullets.push({ x: Math.random() * BOX_W, y: -12, vx: 0, vy: 95, r: 12, color: mob.color, dmg: A });
          if (Math.random() < 0.5) {
            const fromLeft = Math.random() < 0.5;
            bullets.push({
              x: fromLeft ? -10 : BOX_W + 10,
              y: Math.random() * BOX_H,
              vx: fromLeft ? 120 : -120,
              vy: 0,
              r: 8,
              color: "#e8e8f0",
              dmg: A,
            });
          }
          break;
        }
        case "vampire": {
          // swooping fangs that heal the vampire on contact
          if (spawnAcc < 0.32) return;
          spawnAcc = 0;
          const fromLeft = Math.random() < 0.5;
          bullets.push({
            x: fromLeft ? -8 : BOX_W + 8,
            y: Math.random() * BOX_H,
            vx: fromLeft ? 155 : -155,
            vy: (Math.random() - 0.5) * 80,
            r: 6,
            color: "#ff3b54",
            dmg: A,
            heal: true,
          });
          break;
        }
        case "hydro": {
          // rain plus spreading water zones that damage over time
          if (spawnAcc >= 0.26) {
            spawnAcc = 0;
            bullets.push({ x: Math.random() * BOX_W, y: -6, vx: 0, vy: 125, r: 5, color: "#4dd2ff", dmg: A });
          }
          zoneAcc += dt;
          if (zoneAcc >= 1.4) {
            zoneAcc = 0;
            waterZones.push({ x: Math.random() * (BOX_W - 70), y: Math.random() * (BOX_H - 50), w: 70, h: 50, t: 3.5 });
          }
          break;
        }
        case "worm": {
          // erupts upward from the floor; movement is slowed (see frame)
          if (spawnAcc < 0.3) return;
          spawnAcc = 0;
          bullets.push({ x: Math.random() * BOX_W, y: BOX_H + 8, vx: 0, vy: -115, r: 6, color: "#c89a5a", dmg: A });
          break;
        }
        case "inferno": {
          // many small flames; each hit stacks burn (DoT + slow)
          if (spawnAcc < 0.16) return;
          spawnAcc = 0;
          const fromLeft = Math.random() < 0.5;
          bullets.push({
            x: fromLeft ? -6 : BOX_W + 6,
            y: Math.random() * BOX_H,
            vx: fromLeft ? 135 : -135,
            vy: (Math.random() - 0.5) * 50,
            r: 4,
            color: "#ff7b2a",
            dmg: A,
            burn: true,
          });
          break;
        }
        case "gravity": {
          // light spiral; the real threat is the wall-slam (see frame)
          if (spawnAcc < 0.5) return;
          spawnAcc = 0;
          spiralAngle += 0.6;
          for (let k = 0; k < 2; k++) {
            const a = spiralAngle + k * Math.PI;
            bullets.push({ x: BOX_W / 2, y: BOX_H / 2, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85, r: 5, color: "#a98bff", dmg: A });
          }
          break;
        }
        case "aero": {
          // a storm of weak, very fast gusts
          if (spawnAcc < 0.08) return;
          spawnAcc = 0;
          const fromLeft = Math.random() < 0.5;
          bullets.push({
            x: fromLeft ? -6 : BOX_W + 6,
            y: Math.random() * BOX_H,
            vx: fromLeft ? 210 : -210,
            vy: (Math.random() - 0.5) * 60,
            r: 4,
            color: "#cdecff",
            dmg: A,
          });
          break;
        }
        case "genie": {
          // a central gaze-eye firing radial beams
          if (spawnAcc < 0.45) return;
          spawnAcc = 0;
          spiralAngle += 0.4;
          for (let k = 0; k < 6; k++) {
            const a = spiralAngle + (k * Math.PI * 2) / 6;
            bullets.push({ x: BOX_W / 2, y: BOX_H / 2, vx: Math.cos(a) * 105, vy: Math.sin(a) * 105, r: 5, color: "#ffe066", dmg: A });
          }
          break;
        }
        case "titan": {
          // the real threat is the safe-zone quake (see frame); a little rubble too
          if (spawnAcc < 0.6) return;
          spawnAcc = 0;
          bullets.push({ x: Math.random() * BOX_W, y: -12, vx: 0, vy: 85, r: 10, color: "#b98a4a", dmg: A });
          break;
        }
        case "lich": {
          // slow drifting skulls; the curse (see frame) is what catches you
          if (spawnAcc < 0.3) return;
          spawnAcc = 0;
          bullets.push({ x: Math.random() * BOX_W, y: -6, vx: (Math.random() - 0.5) * 40, vy: 95, r: 6, color: "#b98bff", dmg: A });
          if (Math.random() < 0.4) {
            const ex = Math.random() < 0.5 ? 0 : BOX_W;
            const ey = Math.random() * BOX_H;
            const ang = Math.atan2(soul.y - ey, soul.x - ex);
            bullets.push({ x: ex, y: ey, vx: Math.cos(ang) * 90, vy: Math.sin(ang) * 90, r: 5, color: "#7d4fcf", dmg: A });
          }
          break;
        }
        case "leviathan": {
          // fast gusts that combine with the wind drift + lightning (see frame)
          if (spawnAcc < 0.14) return;
          spawnAcc = 0;
          const fromLeft = Math.random() < 0.5;
          bullets.push({
            x: fromLeft ? -6 : BOX_W + 6,
            y: Math.random() * BOX_H,
            vx: fromLeft ? 180 : -180,
            vy: (Math.random() - 0.5) * 70,
            r: 4,
            color: "#7fd6ff",
            dmg: A,
          });
          break;
        }
        case "eclipse": {
          // dark bullets flung from the roaming gravity well (see frame)
          if (spawnAcc < 0.4) return;
          spawnAcc = 0;
          spiralAngle += 0.7;
          for (let k = 0; k < 3; k++) {
            const a = spiralAngle + (k * Math.PI * 2) / 3;
            bullets.push({ x: wellX, y: wellY, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95, r: 5, color: "#a06ad6", dmg: A });
          }
          break;
        }
        case "calamity": {
          // Rain phase ONLY: the hovering boss spits a horde of minion bullets.
          // The boss phase fires no projectiles (handled by frame mechanics).
          if (!calRain) return;
          if (spawnAcc < 0.26) return;
          spawnAcc = 0;
          bullets.push({ x: calBossX, y: 22, vx: (Math.random() - 0.5) * 60, vy: 120 + Math.random() * 50, r: 6, color: "#ff5ad0", dmg: A });
          if (Math.random() < 0.5) {
            bullets.push({ x: Math.random() * BOX_W, y: -6, vx: 0, vy: 110, r: 5, color: "#ff9adf", dmg: A });
          }
          break;
        }
      }
    }

    function frame(now: number) {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      elapsed += dt;
      if (invuln > 0) invuln -= dt;
      if (bossKind === "calamity") calBossX = BOX_W / 2 + Math.sin(elapsed * 1.6) * (BOX_W * 0.34);

      // movement speed modifiers (worm slow / inferno burn slow)
      let speedMult = 1;
      if (bossKind === "worm") speedMult = 0.6;
      if (bossKind === "inferno") speedMult = Math.max(0.4, 1 - burnStacks * 0.05);

      // move soul (lich curse inverts the controls while active)
      const sp = 150 * speedMult * dt;
      const inv = mechOn("lich") && curseActive > 0 ? -1 : 1;
      let mvx = 0;
      let mvy = 0;
      if (keys["arrowleft"] || keys["a"]) mvx -= 1;
      if (keys["arrowright"] || keys["d"]) mvx += 1;
      if (keys["arrowup"] || keys["w"]) mvy -= 1;
      if (keys["arrowdown"] || keys["s"]) mvy += 1;
      soul.x += mvx * sp * inv;
      soul.y += mvy * sp * inv;

      // gravity / eclipse wall-slam: telegraph then forcibly drag the soul to a
      // wall. Eclipse ("centripetal calamity") slams harder and more often.
      const eclipseSlam = mechOn("eclipse");
      if (mechOn("gravity") || eclipseSlam) {
        const slamGap = eclipseSlam ? 2.0 : 2.6;
        const slamPush = (eclipseSlam ? 380 : 300) * dt;
        if (slamWarn > 0) {
          slamWarn -= dt;
          if (slamWarn <= 0) slamActive = 0.6;
        } else if (slamActive > 0) {
          slamActive -= dt;
          if (slamDir === "left") soul.x -= slamPush;
          else if (slamDir === "right") soul.x += slamPush;
          else if (slamDir === "up") soul.y -= slamPush;
          else soul.y += slamPush;
        } else {
          slamTimer += dt;
          if (slamTimer >= slamGap) {
            slamTimer = 0;
            slamWarn = eclipseSlam ? 0.8 : 1;
            const dirs: ("left" | "right" | "up" | "down")[] = ["left", "right", "up", "down"];
            slamDir = dirs[Math.floor(Math.random() * 4)];
            Sound.warn();
          }
        }
      }

      // titan: a safe circle is telegraphed, then everywhere outside it erupts
      if (mechOn("titan")) {
        if (quakeWarn > 0) {
          quakeWarn -= dt;
          if (quakeWarn <= 0) {
            const dx = soul.x - safeX;
            const dy = soul.y - safeY;
            if (dx * dx + dy * dy > safeR * safeR) hitSoul(mob.attack * 1.6);
            setShake(true);
            schedule(() => setShake(false), 200);
            Sound.hit();
          }
        } else {
          quakeTimer += dt;
          if (quakeTimer >= 2.8) {
            quakeTimer = 0;
            quakeWarn = 1.5;
            safeX = safeR + Math.random() * (BOX_W - safeR * 2);
            safeY = safeR + Math.random() * (BOX_H - safeR * 2);
            Sound.warn();
          }
        }
      }

      // lich: periodic curse windows that invert the controls (handled above)
      if (mechOn("lich")) {
        if (curseActive > 0) {
          curseActive -= dt;
        } else {
          curseTimer += dt;
          if (curseTimer >= 4) {
            curseTimer = 0;
            curseActive = 2.6;
            Sound.warn();
          }
        }
      }

      // leviathan: a rotating wind that constantly drifts the soul + lightning
      if (mechOn("leviathan")) {
        windAngle += dt * 0.7;
        soul.x += Math.cos(windAngle) * 52 * dt;
        soul.y += Math.sin(windAngle) * 52 * dt;
        if (boltWarn > 0) {
          boltWarn -= dt;
          if (boltWarn <= 0) boltActive = 0.4;
        } else if (boltActive > 0) {
          boltActive -= dt;
          if (Math.abs(soul.x - boltX) < 18) hitSoul(mob.attack);
        } else {
          boltTimer += dt;
          if (boltTimer >= 2) {
            boltTimer = 0;
            boltWarn = 1;
            boltX = 20 + Math.random() * (BOX_W - 40);
            Sound.warn();
          }
        }
      }

      const mLo = soul.r;
      soul.x = Math.max(mLo, Math.min(BOX_W - mLo, soul.x));
      soul.y = Math.max(mLo, Math.min(BOX_H - mLo, soul.y));

      // eclipse ("centripetal calamity"): being crushed against a wall hurts
      // over time, so the slam into a wall is the real danger.
      let onWall = false;
      if (eclipseSlam) {
        const edge = soul.r + 3;
        onWall =
          soul.x <= edge ||
          soul.x >= BOX_W - edge ||
          soul.y <= edge ||
          soul.y >= BOX_H - edge;
        if (onWall) {
          wellT += dt;
          if (wellT >= 0.4) {
            wellT = 0;
            hitSoul(mob.attack * 0.7);
          }
        } else {
          wellT = 0;
        }
      }

      // water zone damage-over-time (hydro)
      for (let i = waterZones.length - 1; i >= 0; i--) {
        waterZones[i].t -= dt;
        if (waterZones[i].t <= 0) waterZones.splice(i, 1);
      }
      // calamity boss phase rolls "water" as a mechanic: spread water zones here
      // (spawnBoss fires no projectiles in the boss phase).
      if (calBoss && calMechs.includes("water")) {
        zoneAcc += dt;
        if (zoneAcc >= 1.6) {
          zoneAcc = 0;
          waterZones.push({ x: Math.random() * (BOX_W - 70), y: Math.random() * (BOX_H - 50), w: 70, h: 50, t: 3.5 });
        }
      }
      if (mechOn("hydro")) {
        waterTick += dt;
        if (waterTick >= 0.6) {
          waterTick = 0;
          const inZone = waterZones.some(
            (z) => soul.x > z.x && soul.x < z.x + z.w && soul.y > z.y && soul.y < z.y + z.h,
          );
          if (inZone) {
            store.damagePlayer(Math.max(1, Math.round(mob.attack * 0.5)));
            if (store.getSnapshot().screen === "dead") finished = true;
          }
        }
      }

      // burn damage-over-time (inferno)
      if (burnStacks > 0) {
        burnTick += dt;
        if (burnTick >= 1) {
          burnTick = 0;
          store.damagePlayer(Math.max(1, burnStacks * 2));
          if (store.getSnapshot().screen === "dead") finished = true;
        }
      }

      if (elapsed < (bossKind ? bossDuration : duration)) {
        if (bossKind) spawnBoss(dt);
        else spawnPattern(dt);
      }

      // update bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < -20 || b.x > BOX_W + 20 || b.y < -20 || b.y > BOX_H + 20) {
          bullets.splice(i, 1);
          continue;
        }
        const dx = b.x - soul.x;
        const dy = b.y - soul.y;
        if (dx * dx + dy * dy < (b.r + soul.r) * (b.r + soul.r) && invuln <= 0) {
          invuln = 0.7;
          const dmg = Math.max(1, Math.round((b.dmg ?? mob.attack) * defenseMultRef.current));
          store.damagePlayer(dmg);
          if (b.burn) burnStacks = Math.min(6, burnStacks + 1);
          if (b.heal) {
            const nh = Math.min(mob.maxHp, enemyHpRef.current + 5);
            enemyHpRef.current = nh;
            setEnemyHp(nh);
          }
          if (store.getSnapshot().screen === "dead") {
            finished = true;
          }
        }
      }

      // draw
      ctx.fillStyle = "#05060f";
      ctx.fillRect(0, 0, BOX_W, BOX_H);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, BOX_W - 3, BOX_H - 3);
      // hydro water zones
      for (const z of waterZones) {
        ctx.fillStyle = "rgba(77,210,255,0.28)";
        ctx.fillRect(Math.floor(z.x), Math.floor(z.y), z.w, z.h);
      }
      // gravity slam warning arrow (blinks while telegraphing)
      if (slamWarn > 0 && Math.floor(elapsed * 10) % 2 === 0) {
        ctx.fillStyle = "#ff5a5a";
        const cx = BOX_W / 2;
        const cy = BOX_H / 2;
        if (slamDir === "left") ctx.fillRect(8, cy - 4, BOX_W / 2 - 8, 8);
        else if (slamDir === "right") ctx.fillRect(cx, cy - 4, BOX_W / 2 - 8, 8);
        else if (slamDir === "up") ctx.fillRect(cx - 4, 8, 8, BOX_H / 2 - 8);
        else ctx.fillRect(cx - 4, cy, 8, BOX_H / 2 - 8);
      }
      // titan: safe circle (green) while telegraphing; red flash on the quake
      if (mechOn("titan") && quakeWarn > 0) {
        ctx.strokeStyle = Math.floor(elapsed * 8) % 2 === 0 ? "#7dff8a" : "#3aa845";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(safeX, safeY, safeR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(125,255,138,0.12)";
        ctx.fillRect(0, 0, BOX_W, BOX_H);
      }
      // lich: purple curse overlay while controls are inverted
      if (mechOn("lich") && curseActive > 0) {
        ctx.fillStyle = "rgba(150,80,210,0.22)";
        ctx.fillRect(0, 0, BOX_W, BOX_H);
      }
      // leviathan: lightning column telegraph (blinks) then bright strike
      if (mechOn("leviathan")) {
        if (boltWarn > 0 && Math.floor(elapsed * 10) % 2 === 0) {
          ctx.fillStyle = "rgba(255,255,180,0.25)";
          ctx.fillRect(boltX - 18, 0, 36, BOX_H);
        }
        if (boltActive > 0) {
          ctx.fillStyle = "#eaf6ff";
          ctx.fillRect(boltX - 14, 0, 28, BOX_H);
        }
      }
      // eclipse: glowing crush-walls; brighter where the soul is being pinned
      if (eclipseSlam) {
        const band = 10;
        ctx.fillStyle = onWall ? "rgba(255,90,90,0.5)" : "rgba(160,106,214,0.35)";
        ctx.fillRect(0, 0, BOX_W, band);
        ctx.fillRect(0, BOX_H - band, BOX_W, band);
        ctx.fillRect(0, 0, band, BOX_H);
        ctx.fillRect(BOX_W - band, 0, band, BOX_H);
      }
      // calamity: the hovering final boss, drawn up top (both phases)
      if (bossKind === "calamity") {
        const bx = Math.floor(calBossX);
        const by = 18;
        ctx.fillStyle = calRain ? "#ff5ad0" : "#ff2e9a";
        // diamond body
        for (let r = 0; r < 9; r++) {
          const w = 9 - Math.abs(r - 4);
          ctx.fillRect(bx - w, by - 8 + r * 2, w * 2, 2);
        }
        // glowing core eye
        ctx.fillStyle = "#fff0fb";
        ctx.fillRect(bx - 2, by - 1, 4, 4);
      }
      for (const b of bullets) {
        ctx.fillStyle = b.color;
        ctx.fillRect(Math.floor(b.x - b.r), Math.floor(b.y - b.r), b.r * 2, b.r * 2);
      }
      // soul (heart) - red, blinks when invuln
      if (!(invuln > 0 && Math.floor(elapsed * 12) % 2 === 0)) {
        ctx.fillStyle = "#ff2e4d";
        ctx.fillRect(Math.floor(soul.x - 5), Math.floor(soul.y - 4), 4, 4);
        ctx.fillRect(Math.floor(soul.x + 1), Math.floor(soul.y - 4), 4, 4);
        ctx.fillRect(Math.floor(soul.x - 5), Math.floor(soul.y - 1), 10, 4);
        ctx.fillRect(Math.floor(soul.x - 3), Math.floor(soul.y + 3), 6, 3);
        ctx.fillRect(Math.floor(soul.x - 1), Math.floor(soul.y + 6), 2, 2);
      }

      if (finished) {
        cleanup();
        return;
      }
      if (elapsed >= (bossKind ? bossDuration : duration) && bullets.length === 0) {
        cleanup();
        // lich drains life back each turn it survives
        if (bossKind === "lich" && enemyHpRef.current > 0) {
          const nh = Math.min(mob.maxHp, enemyHpRef.current + 35);
          enemyHpRef.current = nh;
          setEnemyHp(nh);
        }
        store.restoreEnergy(6);
        defenseMultRef.current = 1;
        lockRef.current = false;
        setPhase("menu");
        setLog(bossKind === "lich" ? "The Lich drains its wounds shut." : "Your move.");
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    function cleanup() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    }

    raf = requestAnimationFrame(frame);
    return cleanup;
  }, [phase, mob, mobId]);

  // keyboard for timing attack
  useEffect(() => {
    if (phase !== "fight") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        resolveFight();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, resolveFight]);

  const ownedPowers = snap.powers.filter((p) => p.level > 0);

  const menuButtons = [
    { label: "FIGHT", action: startFight },
    { label: "POWER", action: () => setPhase("ability") },
    { label: "ITEM", action: () => setPhase("item") },
    { label: "FLEE", action: tryFlee },
  ];

  const consumables = snap.inventory.filter((s) => {
    const d = ITEMS[s.id];
    return d && (d.healHp || d.healEnergy);
  });

  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-4 select-none"
      style={{ background: "radial-gradient(circle at 50% 30%, #14112a, #050510)", fontFamily: PIXEL_FONT }}
    >
      {/* Enemy */}
      <div
        className="flex flex-col items-center gap-3"
        style={{ transform: shake ? "translateX(4px)" : "none", transition: "transform 60ms" }}
      >
        <div
          className="flex items-center justify-center"
          style={{
            width: 92,
            height: 92,
            background: mob.color,
            boxShadow: `0 0 24px ${mob.color}`,
            imageRendering: "pixelated",
          }}
        >
          <span style={{ fontSize: 44, color: "#0a0a12" }}>{mob.glyph}</span>
        </div>
        <div className="text-white text-[11px] tracking-widest">{mob.name.toUpperCase()}</div>
        {mob.bossKind === "calamity" && calMinions > 0 ? (
          <div className="text-[#ff5ad0] text-[10px] tracking-widest">HORDE: {calMinions}</div>
        ) : (
          <div className="w-64 h-3 bg-black border-2 border-white">
            <div
              className="h-full"
              style={{ width: `${(enemyHp / mob.maxHp) * 100}%`, background: "#ff2e4d", transition: "width 120ms" }}
            />
          </div>
        )}
      </div>

      {/* Message / Soul box */}
      {phase === "enemyTurn" ? (
        <canvas
          ref={canvasRef}
          width={BOX_W}
          height={BOX_H}
          style={{ imageRendering: "pixelated", border: "0px" }}
        />
      ) : (
        <div
          className="w-[360px] min-h-[88px] bg-black border-4 border-white p-3 text-white text-[11px] leading-relaxed flex items-center"
        >
          {log}
        </div>
      )}

      {/* Player resource bars */}
      <div className="w-[360px] flex flex-col gap-1">
        <div className="flex items-center gap-2 text-white text-[9px]">
          <span className="w-10">HP</span>
          <div className="flex-1 h-3 bg-black border-2 border-white">
            <div className="h-full bg-[#4dff7a]" style={{ width: `${(snap.stats.hp / snap.stats.maxHp) * 100}%` }} />
          </div>
          <span className="w-16 text-right">{snap.stats.hp}/{snap.stats.maxHp}</span>
        </div>
        <div className="flex items-center gap-2 text-white text-[9px]">
          <span className="w-10">EN</span>
          <div className="flex-1 h-3 bg-black border-2 border-white">
            <div className="h-full bg-[#4dd2ff]" style={{ width: `${(snap.stats.energy / snap.stats.maxEnergy) * 100}%` }} />
          </div>
          <span className="w-16 text-right">{snap.stats.energy}/{snap.stats.maxEnergy}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="w-[360px]">
        {phase === "menu" && (
          <div className="grid grid-cols-4 gap-2">
            {menuButtons.map((b, i) => (
              <button
                key={b.label}
                onMouseEnter={() => setMenuIndex(i)}
                onClick={() => {
                  Sound.select();
                  b.action();
                }}
                className="border-2 border-white text-white text-[10px] py-3 hover-elevate active-elevate-2"
                style={{ background: menuIndex === i ? "#ffd166" : "transparent", color: menuIndex === i ? "#000" : "#fff" }}
              >
                {b.label}
              </button>
            ))}
          </div>
        )}

        {phase === "fight" && (
          <div className="flex flex-col gap-3">
            <div className="relative h-8 bg-black border-2 border-white overflow-hidden">
              <div className="absolute top-0 bottom-0 left-1/2 w-1 bg-[#4dff7a] -translate-x-1/2" />
              <div
                className="absolute top-0 bottom-0 w-2 bg-[#ffd166]"
                style={{ left: `calc(${marker * 100}% - 4px)` }}
              />
            </div>
            <button
              onClick={resolveFight}
              className="border-2 border-white text-white text-[10px] py-3 hover-elevate active-elevate-2"
            >
              STRIKE (Space)
            </button>
          </div>
        )}

        {phase === "ability" && (
          <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto">
            {ownedPowers.map((p) => {
              const def = POWERS[p.id];
              const abilities = unlockedAbilities(p.id, p.level);
              return (
                <div key={p.id} className="flex flex-col gap-1">
                  <div className="text-[9px] tracking-widest" style={{ color: def.color }}>
                    {def.name.toUpperCase()} Lv{p.level}
                  </div>
                  {abilities.map((a) => {
                    const affordable = snap.stats.energy >= a.energyCost || a.energyCost === 0;
                    return (
                      <button
                        key={a.name}
                        disabled={!affordable}
                        onClick={() => useAbility(p.id, a)}
                        className="flex justify-between border-2 border-white text-white text-[9px] px-2 py-2 hover-elevate active-elevate-2 disabled:opacity-40"
                      >
                        <span>{a.name}</span>
                        <span className="text-[#4dd2ff]">{a.energyCost > 0 ? `${a.energyCost} EN` : "free"}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
            <button
              onClick={() => setPhase("menu")}
              className="border-2 border-white text-white text-[9px] py-2 mt-1 hover-elevate active-elevate-2"
            >
              BACK
            </button>
          </div>
        )}

        {phase === "item" && (
          <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto">
            {consumables.length === 0 && (
              <div className="text-white text-[9px] text-center py-2">No usable items.</div>
            )}
            {consumables.map((s) => {
              const d = ITEMS[s.id];
              return (
                <button
                  key={s.id}
                  onClick={() => useItem(s.id)}
                  className="flex justify-between border-2 border-white text-white text-[9px] px-2 py-2 hover-elevate active-elevate-2"
                >
                  <span>{d.name} x{s.count}</span>
                  <span className="text-[#4dff7a]">
                    {d.healHp ? `+${d.healHp} HP` : ""} {d.healEnergy ? `+${d.healEnergy} EN` : ""}
                  </span>
                </button>
              );
            })}
            <button
              onClick={() => setPhase("menu")}
              className="border-2 border-white text-white text-[9px] py-2 mt-1 hover-elevate active-elevate-2"
            >
              BACK
            </button>
          </div>
        )}

        {phase === "enemyTurn" && (
          <div className="text-center text-white text-[9px] tracking-widest">
            DODGE! — ARROWS / WASD TO MOVE
          </div>
        )}
      </div>
    </div>
  );
}
