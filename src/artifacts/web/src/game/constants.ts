export const TILE_SIZE = 24;
export const WORLD_WIDTH = 320;
export const WORLD_HEIGHT = 160;
export const SURFACE_BASE = 50; // average surface row
export const GRAVITY = 0.55;
export const MOVE_SPEED = 3.4;
export const JUMP_VELOCITY = -9.5;
export const MAX_FALL = 14;
export const REACH = 4.4; // tiles the player can mine/place within

export enum Tile {
  Air = 0,
  Grass = 1,
  Dirt = 2,
  Stone = 3,
  Wood = 4,
  Leaves = 5,
  CoalOre = 6,
  IronOre = 7,
  GoldOre = 8,
  AetherCrystal = 9,
  Bedrock = 10,
  Water = 11,
  Sand = 12,
  Torch = 13,
  Plank = 14,
  DiamondOre = 15,
  RubyOre = 16,
  EmeraldOre = 17,
  OnyxOre = 18,
  Glass = 19,
  Door = 20,
  Roof = 21,
  Snow = 22,
  Cactus = 23,
  Frost = 24,
  TempleBrick = 25,
  VoidBrick = 26,
}

export interface TileDef {
  name: string;
  color: string;
  shade: string;
  solid: boolean;
  mineable: boolean;
  hardness: number; // hits to break with bare hands (modified by tools)
  drop?: string; // item id dropped
}

export const TILE_DEFS: Record<Tile, TileDef> = {
  [Tile.Air]: { name: "Air", color: "transparent", shade: "transparent", solid: false, mineable: false, hardness: 0 },
  [Tile.Grass]: { name: "Grass", color: "#5fbf52", shade: "#3f8c39", solid: true, mineable: true, hardness: 2, drop: "dirt" },
  [Tile.Dirt]: { name: "Dirt", color: "#9a6a3c", shade: "#744f2c", solid: true, mineable: true, hardness: 2, drop: "dirt" },
  [Tile.Stone]: { name: "Stone", color: "#8a8f99", shade: "#646a75", solid: true, mineable: true, hardness: 4, drop: "stone" },
  [Tile.Wood]: { name: "Wood", color: "#7a5230", shade: "#583a20", solid: true, mineable: true, hardness: 3, drop: "wood" },
  [Tile.Leaves]: { name: "Leaves", color: "#3fa34d", shade: "#2c7a38", solid: false, mineable: true, hardness: 1, drop: "fiber" },
  [Tile.CoalOre]: { name: "Coal", color: "#4a4a52", shade: "#2c2c33", solid: true, mineable: true, hardness: 5, drop: "coal" },
  [Tile.IronOre]: { name: "Iron Ore", color: "#b58a6a", shade: "#8f6a4f", solid: true, mineable: true, hardness: 6, drop: "iron" },
  [Tile.GoldOre]: { name: "Gold Ore", color: "#d9b13b", shade: "#a8852a", solid: true, mineable: true, hardness: 7, drop: "gold" },
  [Tile.AetherCrystal]: { name: "Aether Crystal", color: "#b06bff", shade: "#7d3fcf", solid: true, mineable: true, hardness: 8, drop: "aether" },
  [Tile.Bedrock]: { name: "Bedrock", color: "#2a2a30", shade: "#1a1a1f", solid: true, mineable: false, hardness: 999 },
  [Tile.Water]: { name: "Water", color: "#3a72d9", shade: "#2a55a8", solid: false, mineable: false, hardness: 0 },
  [Tile.Sand]: { name: "Sand", color: "#e6d28a", shade: "#c4ad62", solid: true, mineable: true, hardness: 1, drop: "sand" },
  [Tile.Torch]: { name: "Torch", color: "#ffcf4d", shade: "#e09a2a", solid: false, mineable: true, hardness: 1, drop: "torch" },
  [Tile.Plank]: { name: "Plank", color: "#a9794a", shade: "#855c36", solid: true, mineable: true, hardness: 2, drop: "plank" },
  [Tile.DiamondOre]: { name: "Diamond Ore", color: "#7fe9ff", shade: "#4fb8d6", solid: true, mineable: true, hardness: 9, drop: "diamond" },
  [Tile.RubyOre]: { name: "Ruby Ore", color: "#e23a57", shade: "#a8273f", solid: true, mineable: true, hardness: 9, drop: "ruby" },
  [Tile.EmeraldOre]: { name: "Emerald Ore", color: "#2fc56e", shade: "#1f8a4c", solid: true, mineable: true, hardness: 9, drop: "emerald" },
  [Tile.OnyxOre]: { name: "Onyx Ore", color: "#5a4a66", shade: "#392d44", solid: true, mineable: true, hardness: 9, drop: "onyx" },
  [Tile.Glass]: { name: "Glass", color: "#bfe6f5", shade: "#8fc4dd", solid: true, mineable: true, hardness: 1 },
  [Tile.Door]: { name: "Door", color: "#6e4a28", shade: "#4f351c", solid: false, mineable: true, hardness: 2, drop: "plank" },
  [Tile.Roof]: { name: "Roof", color: "#9c3b2e", shade: "#6e281f", solid: true, mineable: true, hardness: 2, drop: "plank" },
  [Tile.Snow]: { name: "Snow", color: "#eef4fb", shade: "#c4d4e6", solid: true, mineable: true, hardness: 1, drop: "dirt" },
  [Tile.Cactus]: { name: "Cactus", color: "#3f8a4a", shade: "#2c6235", solid: false, mineable: true, hardness: 1, drop: "fiber" },
  [Tile.Frost]: { name: "Frost", color: "#d6ecf5", shade: "#a9cfe0", solid: false, mineable: true, hardness: 1, drop: "fiber" },
  [Tile.TempleBrick]: { name: "Temple Brick", color: "#3a2f4a", shade: "#241d30", solid: true, mineable: true, hardness: 6, drop: "stone" },
  [Tile.VoidBrick]: { name: "Void Brick", color: "#241526", shade: "#140a18", solid: true, mineable: true, hardness: 9, drop: "stone" },
};

export const PIXEL_FONT = '"Press Start 2P", "Courier New", monospace';
