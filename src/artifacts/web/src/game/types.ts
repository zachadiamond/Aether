import type { PowerId } from "./powers";
import type { ShopEntry } from "./items";

export interface ItemStack {
  id: string;
  count: number;
}

export interface PlayerStats {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  level: number;
  xp: number;
  xpToNext: number;
  attack: number;
  defense: number;
}

export interface PowerProgress {
  id: PowerId;
  level: number; // 1..5
}

export interface Entity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mobId: string;
  hp: number;
  facing: number;
  onGround: boolean;
  cooldown: number;
}

export type Screen =
  | "menu"
  | "create"
  | "powers"
  | "overworld"
  | "combat"
  | "shop"
  | "dead"
  | "victory";

export interface SaveMeta {
  worldName: string;
  seed: string;
}

export interface Equipment {
  weapon: string | null;
  armor: string | null;
}

export interface GameSnapshot {
  screen: Screen;
  stats: PlayerStats;
  inventory: ItemStack[];
  powers: PowerProgress[];
  activePower: PowerId | null;
  hotbarIndex: number;
  skillPoints: number;
  meta: SaveMeta;
  message: string;
  killCount: number;
  equipment: Equipment;
  coins: number;
  shopStock: ShopEntry[]; // trade menu of the currently-open villager
}
