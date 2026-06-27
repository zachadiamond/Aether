import { useSyncExternalStore } from "react";
import { emptyInventory, ITEMS, MOBS, RECIPES, rollChestLoot, type Recipe, type ShopEntry } from "./items";
import { POWERS, type PowerId } from "./powers";
import { generateWorld, type World, type Temple, type Chest } from "./world";
import { Sound } from "./sound";
import type {
  GameSnapshot,
  ItemStack,
  PlayerStats,
  PowerProgress,
  Screen,
} from "./types";

const SUMMON_ITEM_BY_POWER: Record<PowerId, string> = {
  cutting: "demonFinger",
  blood: "vampireNecklace",
  water: "snakeCharm",
  earth: "wormEye",
  fire: "infernoAshes",
  gravity: "calamityCore",
  air: "paroxysmCloud",
  foresight: "crystalBall",
};

function baseStats(): PlayerStats {
  return {
    hp: 100,
    maxHp: 100,
    energy: 50,
    maxEnergy: 50,
    level: 1,
    xp: 0,
    xpToNext: 30,
    attack: 6,
    defense: 0,
  };
}

class GameStore {
  private listeners = new Set<() => void>();
  private snap: GameSnapshot;
  world: World | null = null;
  pendingMob: string | null = null;
  pendingTemple: Temple | null = null;
  player = { x: 0, y: 0, vx: 0, vy: 0, facing: 1, onGround: false };
  // item ids the player has already seen in their inventory, and recipe ids
  // they've already seen as craftable. Used to drive "new!" notification badges
  // on the INV / CRAFT buttons; cleared when the matching panel is opened.
  private seenItems = new Set<string>();
  private seenRecipes = new Set<string>();

  constructor() {
    this.snap = {
      screen: "menu",
      stats: baseStats(),
      inventory: emptyInventory(),
      powers: [],
      activePower: null,
      hotbarIndex: 0,
      skillPoints: 0,
      meta: { worldName: "", seed: "" },
      message: "",
      killCount: 0,
      equipment: { weapon: null, armor: null },
      coins: 0,
      shopStock: [],
    };
  }

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  getSnapshot = (): GameSnapshot => this.snap;

  private emit(): void {
    this.snap = { ...this.snap };
    this.listeners.forEach((l) => l());
  }

  private update(partial: Partial<GameSnapshot>): void {
    this.snap = { ...this.snap, ...partial };
    this.listeners.forEach((l) => l());
  }

  setScreen(screen: Screen): void {
    this.update({ screen });
  }

  setMessage(message: string): void {
    this.update({ message });
  }

  startNewWorld(worldName: string, seed: string, power: PowerId): void {
    const finalSeed = seed.trim() || Math.random().toString(36).slice(2, 9);
    this.seenItems = new Set();
    this.seenRecipes = new Set();
    this.world = generateWorld(finalSeed);
    this.player = {
      x: this.world.spawnX * 24 + 4,
      y: this.world.spawnY * 24,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
    };
    const powers: PowerProgress[] = [{ id: power, level: 1 }];
    const cheat = worldName.trim().toLowerCase() === "spawn";
    const stats = baseStats();
    let skillPoints = 0;
    const inventory = emptyInventory();
    if (cheat) {
      while (stats.level < 5) {
        stats.level += 1;
        stats.maxHp += 12;
        stats.maxEnergy += 8;
        stats.attack += 2;
        stats.xpToNext = Math.floor(stats.xpToNext * 1.45 + 10);
        skillPoints += 1;
      }
      stats.hp = stats.maxHp;
      stats.energy = stats.maxEnergy;
      skillPoints += 4;
      const summon = SUMMON_ITEM_BY_POWER[power];
      if (summon) inventory.push({ id: summon, count: 1 });
    }
    this.snap = {
      screen: "overworld",
      stats,
      inventory,
      powers,
      activePower: power,
      hotbarIndex: 0,
      skillPoints,
      meta: { worldName: worldName.trim() || "New World", seed: finalSeed },
      message: cheat
        ? `Spawn cheat active: ${POWERS[power].name} unleashed.`
        : `${POWERS[power].name} flows through you.`,
      killCount: 0,
      equipment: { weapon: null, armor: null },
      coins: cheat ? 200 : 0,
      shopStock: [],
    };
    this.emit();
    Sound.confirm();
  }

  // ---- inventory helpers ----
  addItem(id: string, count = 1): void {
    const inv = this.snap.inventory.map((s) => ({ ...s }));
    const def = ITEMS[id];
    if (!def) return;
    if (def.stackable) {
      const existing = inv.find((s) => s.id === id);
      if (existing) existing.count += count;
      else inv.push({ id, count });
    } else {
      for (let i = 0; i < count; i++) inv.push({ id, count: 1 });
    }
    this.update({ inventory: inv });
  }

  removeItem(id: string, count = 1): boolean {
    const inv = this.snap.inventory.map((s) => ({ ...s }));
    let remaining = count;
    for (let i = inv.length - 1; i >= 0 && remaining > 0; i--) {
      if (inv[i].id === id) {
        const take = Math.min(inv[i].count, remaining);
        inv[i].count -= take;
        remaining -= take;
        if (inv[i].count <= 0) inv.splice(i, 1);
      }
    }
    if (remaining > 0) return false;
    this.update({ inventory: inv });
    return true;
  }

  countItem(id: string): number {
    return this.snap.inventory
      .filter((s) => s.id === id)
      .reduce((a, b) => a + b.count, 0);
  }

  setHotbar(index: number): void {
    this.update({ hotbarIndex: index });
  }

  getHotbarItem(): ItemStack | null {
    return this.snap.inventory[this.snap.hotbarIndex] ?? null;
  }

  // Delete one unit from the currently selected hotbar slot.
  deleteHotbarItem(): boolean {
    const inv = this.snap.inventory.map((s) => ({ ...s }));
    const i = this.snap.hotbarIndex;
    if (!inv[i]) return false;
    inv[i].count -= 1;
    if (inv[i].count <= 0) inv.splice(i, 1);
    this.update({ inventory: inv });
    return true;
  }

  // Swap two inventory slots (used to rearrange items / the hotbar).
  swapSlots(a: number, b: number): void {
    if (a === b) return;
    const inv = this.snap.inventory.map((s) => ({ ...s }));
    if (a < 0 || b < 0 || a >= inv.length || b >= inv.length) return;
    [inv[a], inv[b]] = [inv[b], inv[a]];
    this.update({ inventory: inv });
  }

  // ---- equipment ----
  equipItem(id: string): boolean {
    const def = ITEMS[id];
    if (!def?.equip) return false;
    // must have it in inventory
    if (this.countItem(id) <= 0) return false;
    const eq = { ...this.snap.equipment };
    const slot = def.equip;
    // unequip whatever currently occupies this slot (return to inventory)
    if (eq[slot]) this.addItem(eq[slot]!, 1);
    this.removeItem(id, 1);
    eq[slot] = id;
    this.update({ equipment: eq });
    Sound.confirm();
    return true;
  }

  unequip(slot: "weapon" | "armor"): void {
    const eq = { ...this.snap.equipment };
    const cur = eq[slot];
    if (!cur) return;
    eq[slot] = null;
    this.update({ equipment: eq });
    this.addItem(cur, 1);
    Sound.select();
  }

  getAttack(): number {
    const w = this.snap.equipment.weapon ? ITEMS[this.snap.equipment.weapon] : null;
    return this.snap.stats.attack + (w?.attackBonus ?? 0);
  }

  getDefense(): number {
    const a = this.snap.equipment.armor ? ITEMS[this.snap.equipment.armor] : null;
    return this.snap.stats.defense + (a?.defenseBonus ?? 0);
  }

  getPowerBonus(id: PowerId): number {
    let bonus = 0;
    const w = this.snap.equipment.weapon ? ITEMS[this.snap.equipment.weapon] : null;
    const a = this.snap.equipment.armor ? ITEMS[this.snap.equipment.armor] : null;
    if (w && (w.element === id || w.elements?.includes(id))) bonus += w.powerBonus ?? 0;
    if (a && (a.element === id || a.elements?.includes(id))) bonus += a.powerBonus ?? 0;
    return bonus;
  }

  // ---- crafting ----
  canCraft(recipe: Recipe): boolean {
    if (recipe.requiresPower && this.getPowerLevel(recipe.requiresPower) <= 0) return false;
    return recipe.inputs.every((i) => this.countItem(i.id) >= i.count);
  }

  craft(recipe: Recipe): boolean {
    if (!this.canCraft(recipe)) return false;
    recipe.inputs.forEach((i) => this.removeItem(i.id, i.count));
    this.addItem(recipe.output.id, recipe.output.count);
    Sound.craft();
    return true;
  }

  availableRecipes(): Recipe[] {
    return RECIPES;
  }

  // ---- notification badges ----
  // True when the inventory holds an item type the player hasn't acknowledged
  // by opening the INV panel yet.
  hasNewItems(): boolean {
    return this.snap.inventory.some((s) => !this.seenItems.has(s.id));
  }

  markItemsSeen(): void {
    let changed = false;
    for (const s of this.snap.inventory) {
      if (!this.seenItems.has(s.id)) {
        this.seenItems.add(s.id);
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  // True when a recipe just became craftable that the player hasn't acknowledged
  // by opening the CRAFT panel yet.
  hasNewCraftable(): boolean {
    return RECIPES.some((r) => this.canCraft(r) && !this.seenRecipes.has(r.id));
  }

  markRecipesSeen(): void {
    let changed = false;
    for (const r of RECIPES) {
      if (this.canCraft(r) && !this.seenRecipes.has(r.id)) {
        this.seenRecipes.add(r.id);
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  // True when the player can act in the POWERS panel right now: spend a skill
  // point to upgrade an owned power, or learn a new one. This is a live state
  // (no acknowledgement) so the badge clears only once nothing is actionable.
  hasPowerActions(): boolean {
    if (this.canLearnNewPower()) return true;
    if (this.snap.skillPoints <= 0) return false;
    return this.snap.powers.some((p) => p.level < 5);
  }

  // ---- stats ----
  setStats(partial: Partial<PlayerStats>): void {
    this.update({ stats: { ...this.snap.stats, ...partial } });
  }

  damagePlayer(amount: number): void {
    const dmg = Math.max(1, amount - this.getDefense());
    const hp = Math.max(0, this.snap.stats.hp - dmg);
    this.setStats({ hp });
    if (hp <= 0) {
      Sound.defeat();
      this.update({ screen: "dead" });
    } else {
      Sound.hurt();
    }
  }

  healPlayer(amount: number): void {
    const hp = Math.min(this.snap.stats.maxHp, this.snap.stats.hp + amount);
    this.setStats({ hp });
  }

  spendEnergy(amount: number): boolean {
    if (this.snap.stats.energy < amount) return false;
    this.setStats({ energy: this.snap.stats.energy - amount });
    return true;
  }

  restoreEnergy(amount: number): void {
    const energy = Math.min(this.snap.stats.maxEnergy, this.snap.stats.energy + amount);
    this.setStats({ energy });
  }

  regen(): void {
    // gentle out-of-combat regen tick
    const s = this.snap.stats;
    if (s.energy < s.maxEnergy) {
      this.setStats({ energy: Math.min(s.maxEnergy, s.energy + 1) });
    }
  }

  // ---- xp & leveling ----
  gainXp(amount: number): void {
    let { xp, xpToNext, level, maxHp, maxEnergy, attack } = this.snap.stats;
    let skillPoints = this.snap.skillPoints;
    xp += amount;
    let leveled = false;
    while (xp >= xpToNext) {
      xp -= xpToNext;
      level += 1;
      maxHp += 12;
      maxEnergy += 8;
      attack += 2;
      xpToNext = Math.floor(xpToNext * 1.45 + 10);
      skillPoints += 1;
      leveled = true;
    }
    this.update({
      stats: {
        ...this.snap.stats,
        xp,
        xpToNext,
        level,
        maxHp,
        maxEnergy,
        attack,
        hp: leveled ? maxHp : this.snap.stats.hp,
        energy: leveled ? maxEnergy : this.snap.stats.energy,
      },
      skillPoints,
    });
    if (leveled) Sound.levelUp();
  }

  // ---- powers ----
  upgradePower(id: PowerId): boolean {
    if (this.snap.skillPoints <= 0) return false;
    const powers = this.snap.powers.map((p) => ({ ...p }));
    const existing = powers.find((p) => p.id === id);
    if (existing) {
      if (existing.level >= 5) return false;
      existing.level += 1;
    } else {
      powers.push({ id, level: 1 });
    }
    this.update({ powers, skillPoints: this.snap.skillPoints - 1 });
    Sound.confirm();
    return true;
  }

  getPowerLevel(id: PowerId): number {
    return this.snap.powers.find((p) => p.id === id)?.level ?? 0;
  }

  // Has the player fully mastered (Lv 5) at least one power?
  hasMaxedPower(): boolean {
    return this.snap.powers.some((p) => p.level >= 5);
  }

  // Learning a brand-new power requires a Runebook AND an already-maxed power.
  canLearnNewPower(): boolean {
    return this.hasMaxedPower() && this.countItem("runebook") > 0;
  }

  // Consume a Runebook to learn a new (unowned) power at level 1.
  learnPower(id: PowerId): boolean {
    if (this.getPowerLevel(id) > 0) return false;
    if (!this.canLearnNewPower()) return false;
    if (!this.removeItem("runebook", 1)) return false;
    const powers = this.snap.powers.map((p) => ({ ...p }));
    powers.push({ id, level: 1 });
    this.update({ powers });
    Sound.confirm();
    return true;
  }

  setActivePower(id: PowerId): void {
    if (this.getPowerLevel(id) <= 0) return;
    this.update({ activePower: id });
  }

  // ---- combat lifecycle ----
  startCombat(mobId: string, temple: Temple | null = null): void {
    // Only ever begin a fight from the overworld so an in-progress combat or
    // shop can never be overwritten mid-state.
    if (this.snap.screen !== "overworld") return;
    this.pendingMob = mobId;
    this.pendingTemple = temple;
    Sound.encounter();
    this.update({ screen: "combat", message: MOBS[mobId].taunt });
  }

  // Loot a buried chest: roll its biome-themed contents into the inventory and
  // mark it opened. Returns the granted stacks (empty if already opened).
  openChest(chest: Chest): { id: string; count: number }[] {
    if (chest.opened) return [];
    chest.opened = true;
    const loot = rollChestLoot(chest.biome);
    loot.forEach((l) => this.addItem(l.id, l.count));
    Sound.pickup();
    const summary = loot.map((l) => `${ITEMS[l.id]?.name ?? l.id} x${l.count}`).join(", ");
    this.update({ message: `Treasure chest! ${summary}` });
    return loot;
  }

  endCombat(victory: boolean, mobId: string): void {
    if (victory) {
      // A slain temple guardian leaves its altar dormant forever.
      if (this.pendingTemple) this.pendingTemple.defeated = true;
      const mob = MOBS[mobId];
      this.gainXp(mob.xp);
      mob.drops.forEach((d) => {
        if (Math.random() < d.chance) this.addItem(d.id, d.count);
      });
      // Coins scale with the mob's strength (bosses' high xp pays out big).
      const coins = Math.max(1, Math.round(mob.xp * 0.5 + Math.random() * mob.xp * 0.3));
      this.update({
        screen: "overworld",
        killCount: this.snap.killCount + 1,
        coins: this.snap.coins + coins,
        message: `Defeated ${mob.name}! +${mob.xp} XP, +${coins} coins`,
      });
      Sound.victory();
    } else {
      this.update({ screen: "overworld" });
    }
    this.pendingMob = null;
    this.pendingTemple = null;
  }

  fleeCombat(): void {
    this.pendingMob = null;
    this.pendingTemple = null;
    this.update({ screen: "overworld", message: "You slipped away." });
  }

  // ---- village shop ----
  openShop(stock: ShopEntry[]): void {
    // Only reachable from the overworld; never interrupt combat or other screens.
    if (this.snap.screen !== "overworld") return;
    Sound.select();
    this.update({ screen: "shop", shopStock: stock });
  }

  closeShop(): void {
    Sound.select();
    this.update({ screen: "overworld", shopStock: [] });
  }

  buyItem(id: string, price: number): boolean {
    if (this.snap.coins < price) {
      this.update({ message: "Not enough coins." });
      Sound.select();
      return false;
    }
    const def = ITEMS[id];
    if (!def) return false;
    this.update({ coins: this.snap.coins - price });
    this.addItem(id, 1);
    Sound.confirm();
    return true;
  }

  respawn(): void {
    this.setStats({
      ...baseStats(),
      level: this.snap.stats.level,
      maxHp: this.snap.stats.maxHp,
      hp: this.snap.stats.maxHp,
      maxEnergy: this.snap.stats.maxEnergy,
      energy: this.snap.stats.maxEnergy,
      attack: this.snap.stats.attack,
      xp: this.snap.stats.xp,
      xpToNext: this.snap.stats.xpToNext,
    });
    // Teleport the player back to the world's original spawn point.
    if (this.world) {
      this.player.x = this.world.spawnX * 24 + 4;
      this.player.y = this.world.spawnY * 24;
      this.player.vx = 0;
      this.player.vy = 0;
    }
    this.update({ screen: "overworld", message: "You awaken at spawn..." });
  }

  // Return to the main menu but KEEP the world in memory so the player can
  // resume it via CONTINUE. Used by the in-game MENU button.
  pauseToMenu(): void {
    this.update({ screen: "menu", message: "" });
  }

  // Resume the world left running when the menu was opened mid-game.
  resumeWorld(): void {
    if (!this.world) return;
    this.update({ screen: "overworld", message: "" });
  }

  toMenu(): void {
    this.world = null;
    this.update({ screen: "menu", message: "" });
  }
}

export const store = new GameStore();

export function useGame(): GameSnapshot {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
