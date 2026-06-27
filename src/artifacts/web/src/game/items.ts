import { Tile } from "./constants";
import type { PowerId } from "./powers";

export interface ItemDef {
  id: string;
  name: string;
  color: string;
  glyph: string;
  placeable?: Tile; // if it can be placed as a tile
  toolPower?: number; // mining speed bonus
  healHp?: number;
  healEnergy?: number;
  stackable: boolean;
  // left-click use while held in the overworld
  useAction?: "teleport" | "summon";
  summonBoss?: string; // boss mob id summoned by this item
  // equipment
  equip?: "weapon" | "armor";
  attackBonus?: number;
  defenseBonus?: number;
  element?: PowerId; // power this gear is themed to / buffs
  elements?: PowerId[]; // gear that buffs more than one power (e.g. gemstone gear)
  powerBonus?: number; // bonus ability damage when its element matches
}

export const ITEMS: Record<string, ItemDef> = {
  dirt: {
    id: "dirt",
    name: "Dirt",
    color: "#9a6a3c",
    glyph: "▓",
    placeable: Tile.Dirt,
    stackable: true,
  },
  stone: {
    id: "stone",
    name: "Stone",
    color: "#8a8f99",
    glyph: "▓",
    placeable: Tile.Stone,
    stackable: true,
  },
  wood: {
    id: "wood",
    name: "Wood",
    color: "#7a5230",
    glyph: "❘",
    placeable: Tile.Wood,
    stackable: true,
  },
  plank: {
    id: "plank",
    name: "Plank",
    color: "#a9794a",
    glyph: "▤",
    placeable: Tile.Plank,
    stackable: true,
  },
  fiber: {
    id: "fiber",
    name: "Fiber",
    color: "#5fbf52",
    glyph: "≀",
    stackable: true,
  },
  sand: {
    id: "sand",
    name: "Sand",
    color: "#e6d28a",
    glyph: "▒",
    placeable: Tile.Sand,
    stackable: true,
  },
  coal: {
    id: "coal",
    name: "Coal",
    color: "#3a3a40",
    glyph: "◆",
    stackable: true,
  },
  iron: {
    id: "iron",
    name: "Iron",
    color: "#c4a487",
    glyph: "◆",
    stackable: true,
  },
  gold: {
    id: "gold",
    name: "Gold",
    color: "#d9b13b",
    glyph: "◆",
    stackable: true,
  },
  aether: {
    id: "aether",
    name: "Aether Shard",
    color: "#b06bff",
    glyph: "✦",
    stackable: true,
  },
  torch: {
    id: "torch",
    name: "Torch",
    color: "#ffcf4d",
    glyph: "۶",
    placeable: Tile.Torch,
    stackable: true,
  },
  glass: {
    id: "glass",
    name: "Glass",
    color: "#bfe9f2",
    glyph: "▢",
    placeable: Tile.Glass,
    stackable: true,
  },

  // gemstones (tiny veins mined at any depth) — used to craft the Runebook
  diamond: {
    id: "diamond",
    name: "Diamond",
    color: "#7fe9ff",
    glyph: "◈",
    stackable: true,
  },
  ruby: {
    id: "ruby",
    name: "Ruby",
    color: "#ff4d6d",
    glyph: "◈",
    stackable: true,
  },
  emerald: {
    id: "emerald",
    name: "Emerald",
    color: "#4dff9e",
    glyph: "◈",
    stackable: true,
  },
  onyx: {
    id: "onyx",
    name: "Onyx",
    color: "#a99ab8",
    glyph: "◈",
    stackable: true,
  },

  // crafted
  woodPick: {
    id: "woodPick",
    name: "Wood Pickaxe",
    color: "#a9794a",
    glyph: "⛏",
    toolPower: 1.6,
    stackable: false,
  },
  stonePick: {
    id: "stonePick",
    name: "Stone Pickaxe",
    color: "#8a8f99",
    glyph: "⛏",
    toolPower: 2.4,
    stackable: false,
  },
  ironPick: {
    id: "ironPick",
    name: "Iron Pickaxe",
    color: "#c4a487",
    glyph: "⛏",
    toolPower: 3.6,
    stackable: false,
  },
  potion: {
    id: "potion",
    name: "Health Potion",
    color: "#ff4d6d",
    glyph: "♥",
    healHp: 40,
    stackable: true,
  },
  energyTonic: {
    id: "energyTonic",
    name: "Energy Tonic",
    color: "#4dd2ff",
    glyph: "✧",
    healEnergy: 40,
    stackable: true,
  },
  aetherCore: {
    id: "aetherCore",
    name: "Aether Core",
    color: "#b06bff",
    glyph: "❂",
    stackable: true,
  },
  runebook: {
    id: "runebook",
    name: "Runebook",
    color: "#c98bff",
    glyph: "✶",
    stackable: true,
  },

  // utility
  teleportScroll: {
    id: "teleportScroll",
    name: "Teleportation Scroll",
    color: "#7dd0ff",
    glyph: "✶",
    stackable: true,
    useAction: "teleport",
  },

  // ---- boss summoning items (left-click to summon; gated by element) ----
  demonFinger: {
    id: "demonFinger",
    name: "Ancient Demon Finger",
    color: "#d4d4dc",
    glyph: "☠",
    stackable: true,
    useAction: "summon",
    summonBoss: "demon",
  },
  vampireNecklace: {
    id: "vampireNecklace",
    name: "Flying Vampire Necklace",
    color: "#c4263a",
    glyph: "✜",
    stackable: true,
    useAction: "summon",
    summonBoss: "vampire",
  },
  snakeCharm: {
    id: "snakeCharm",
    name: "Hydrokinetic Snake Charm",
    color: "#3a9fd9",
    glyph: "≈",
    stackable: true,
    useAction: "summon",
    summonBoss: "hydro",
  },
  wormEye: {
    id: "wormEye",
    name: "Monstrous Worm Eye",
    color: "#9a6a3c",
    glyph: "◉",
    stackable: true,
    useAction: "summon",
    summonBoss: "worm",
  },
  infernoAshes: {
    id: "infernoAshes",
    name: "Inferno Phantom Ashes",
    color: "#ff5a36",
    glyph: "✷",
    stackable: true,
    useAction: "summon",
    summonBoss: "inferno",
  },
  calamityCore: {
    id: "calamityCore",
    name: "Centripetal Calamity Core",
    color: "#7d4fff",
    glyph: "◍",
    stackable: true,
    useAction: "summon",
    summonBoss: "gravity",
  },
  paroxysmCloud: {
    id: "paroxysmCloud",
    name: "Aerodynamic Paroxysm Cloud",
    color: "#bfe3ff",
    glyph: "≋",
    stackable: true,
    useAction: "summon",
    summonBoss: "aero",
  },
  crystalBall: {
    id: "crystalBall",
    name: "Genie Crystal Ball",
    color: "#ffe066",
    glyph: "◎",
    stackable: true,
    useAction: "summon",
    summonBoss: "genie",
  },

  // ---- boss gear (weapons + armor that buff the matching element) ----
  demonEdge: {
    id: "demonEdge",
    name: "Demon Edge",
    color: "#e8e8f0",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 9,
    element: "cutting",
    powerBonus: 7,
  },
  demonPlate: {
    id: "demonPlate",
    name: "Demonhide Plate",
    color: "#b9b9c4",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 7,
    element: "cutting",
    powerBonus: 3,
  },
  sanguineFang: {
    id: "sanguineFang",
    name: "Sanguine Fang",
    color: "#ff3b54",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 10,
    element: "blood",
    powerBonus: 7,
  },
  vampShroud: {
    id: "vampShroud",
    name: "Vampiric Shroud",
    color: "#8a1c2c",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 8,
    element: "blood",
    powerBonus: 4,
  },
  tideTrident: {
    id: "tideTrident",
    name: "Tidecaller Trident",
    color: "#4dd2ff",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 8,
    element: "water",
    powerBonus: 6,
  },
  abyssalScales: {
    id: "abyssalScales",
    name: "Abyssal Scales",
    color: "#2a6fa8",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 6,
    element: "water",
    powerBonus: 3,
  },
  wyrmMaul: {
    id: "wyrmMaul",
    name: "Wyrmtooth Maul",
    color: "#c89a5a",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 7,
    element: "earth",
    powerBonus: 5,
  },
  carapaceMail: {
    id: "carapaceMail",
    name: "Carapace Mail",
    color: "#7a5230",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 5,
    element: "earth",
    powerBonus: 2,
  },
  cinderbrand: {
    id: "cinderbrand",
    name: "Cinderbrand",
    color: "#ff7b2a",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 9,
    element: "fire",
    powerBonus: 6,
  },
  emberMail: {
    id: "emberMail",
    name: "Emberforged Mail",
    color: "#c4421a",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 6,
    element: "fire",
    powerBonus: 3,
  },
  singularityBlade: {
    id: "singularityBlade",
    name: "Singularity Blade",
    color: "#a98bff",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 9,
    element: "gravity",
    powerBonus: 7,
  },
  voidPlate: {
    id: "voidPlate",
    name: "Voidsteel Plate",
    color: "#5b3fc4",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 7,
    element: "gravity",
    powerBonus: 3,
  },
  galewing: {
    id: "galewing",
    name: "Galewing Lance",
    color: "#cdecff",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 7,
    element: "air",
    powerBonus: 5,
  },
  zephyrCloak: {
    id: "zephyrCloak",
    name: "Zephyr Cloak",
    color: "#8fc4e8",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 6,
    element: "air",
    powerBonus: 3,
  },
  wishbreaker: {
    id: "wishbreaker",
    name: "Wishbreaker",
    color: "#ffe066",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 6,
    element: "foresight",
    powerBonus: 8,
  },
  oracleRobe: {
    id: "oracleRobe",
    name: "Oracle Robe",
    color: "#d9c24a",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 4,
    element: "foresight",
    powerBonus: 5,
  },

  // ---- gemstone gear (craftable from gems; each buffs TWO powers, slightly weaker than boss gear) ----
  onyxBlade: {
    id: "onyxBlade",
    name: "Onyx Blade",
    color: "#5a5466",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 6,
    elements: ["earth", "fire"],
    powerBonus: 4,
  },
  onyxAegis: {
    id: "onyxAegis",
    name: "Onyx Aegis",
    color: "#3d3946",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 4,
    elements: ["earth", "fire"],
    powerBonus: 2,
  },
  emeraldBlade: {
    id: "emeraldBlade",
    name: "Emerald Blade",
    color: "#2ecc71",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 6,
    elements: ["gravity", "cutting"],
    powerBonus: 4,
  },
  emeraldAegis: {
    id: "emeraldAegis",
    name: "Emerald Aegis",
    color: "#23a35a",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 4,
    elements: ["gravity", "cutting"],
    powerBonus: 2,
  },
  diamondBlade: {
    id: "diamondBlade",
    name: "Diamond Blade",
    color: "#7fe9ff",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 6,
    elements: ["water", "air"],
    powerBonus: 4,
  },
  diamondAegis: {
    id: "diamondAegis",
    name: "Diamond Aegis",
    color: "#5cc6e0",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 4,
    elements: ["water", "air"],
    powerBonus: 2,
  },
  rubyBlade: {
    id: "rubyBlade",
    name: "Ruby Blade",
    color: "#ff4d6d",
    glyph: "⚔",
    stackable: false,
    equip: "weapon",
    attackBonus: 6,
    elements: ["blood", "foresight"],
    powerBonus: 4,
  },
  rubyAegis: {
    id: "rubyAegis",
    name: "Ruby Aegis",
    color: "#d63b57",
    glyph: "▣",
    stackable: false,
    equip: "armor",
    defenseBonus: 4,
    elements: ["blood", "foresight"],
    powerBonus: 2,
  },
};

export interface Recipe {
  id: string;
  output: { id: string; count: number };
  inputs: { id: string; count: number }[];
  requiresPower?: PowerId; // recipe only available if the player owns this power
}

export const RECIPES: Recipe[] = [
  {
    id: "r_plank",
    output: { id: "plank", count: 4 },
    inputs: [{ id: "wood", count: 1 }],
  },
  {
    id: "r_torch",
    output: { id: "torch", count: 4 },
    inputs: [
      { id: "wood", count: 1 },
      { id: "coal", count: 1 },
    ],
  },
  {
    id: "r_woodPick",
    output: { id: "woodPick", count: 1 },
    inputs: [{ id: "plank", count: 5 }],
  },
  {
    id: "r_stonePick",
    output: { id: "stonePick", count: 1 },
    inputs: [
      { id: "plank", count: 2 },
      { id: "stone", count: 6 },
    ],
  },
  {
    id: "r_ironPick",
    output: { id: "ironPick", count: 1 },
    inputs: [
      { id: "plank", count: 2 },
      { id: "iron", count: 6 },
    ],
  },
  {
    id: "r_potion",
    output: { id: "potion", count: 1 },
    inputs: [
      { id: "fiber", count: 3 },
      { id: "iron", count: 1 },
    ],
  },
  {
    id: "r_energyTonic",
    output: { id: "energyTonic", count: 1 },
    inputs: [
      { id: "fiber", count: 2 },
      { id: "aether", count: 1 },
    ],
  },
  {
    id: "r_aetherCore",
    output: { id: "aetherCore", count: 1 },
    inputs: [
      { id: "aether", count: 4 },
      { id: "gold", count: 2 },
    ],
  },
  {
    id: "r_runebook",
    output: { id: "runebook", count: 1 },
    inputs: [
      { id: "diamond", count: 4 },
      { id: "ruby", count: 4 },
      { id: "emerald", count: 4 },
      { id: "onyx", count: 4 },
    ],
  },
  {
    id: "r_teleportScroll",
    output: { id: "teleportScroll", count: 2 },
    inputs: [
      { id: "fiber", count: 3 },
      { id: "aether", count: 2 },
    ],
  },

  // gemstone gear — weapon costs 4 of its gem, armor costs 8
  {
    id: "r_onyxBlade",
    output: { id: "onyxBlade", count: 1 },
    inputs: [{ id: "onyx", count: 4 }],
  },
  {
    id: "r_onyxAegis",
    output: { id: "onyxAegis", count: 1 },
    inputs: [{ id: "onyx", count: 8 }],
  },
  {
    id: "r_emeraldBlade",
    output: { id: "emeraldBlade", count: 1 },
    inputs: [{ id: "emerald", count: 4 }],
  },
  {
    id: "r_emeraldAegis",
    output: { id: "emeraldAegis", count: 1 },
    inputs: [{ id: "emerald", count: 8 }],
  },
  {
    id: "r_diamondBlade",
    output: { id: "diamondBlade", count: 1 },
    inputs: [{ id: "diamond", count: 4 }],
  },
  {
    id: "r_diamondAegis",
    output: { id: "diamondAegis", count: 1 },
    inputs: [{ id: "diamond", count: 8 }],
  },
  {
    id: "r_rubyBlade",
    output: { id: "rubyBlade", count: 1 },
    inputs: [{ id: "ruby", count: 4 }],
  },
  {
    id: "r_rubyAegis",
    output: { id: "rubyAegis", count: 1 },
    inputs: [{ id: "ruby", count: 8 }],
  },

  // boss summoning items — each only craftable with the matching power
  {
    id: "r_demonFinger",
    output: { id: "demonFinger", count: 1 },
    inputs: [
      { id: "aetherCore", count: 2 },
      { id: "iron", count: 4 },
    ],
    requiresPower: "cutting",
  },
  {
    id: "r_vampireNecklace",
    output: { id: "vampireNecklace", count: 1 },
    inputs: [
      { id: "aetherCore", count: 2 },
      { id: "gold", count: 4 },
    ],
    requiresPower: "blood",
  },
  {
    id: "r_snakeCharm",
    output: { id: "snakeCharm", count: 1 },
    inputs: [
      { id: "aetherCore", count: 2 },
      { id: "sand", count: 6 },
    ],
    requiresPower: "water",
  },
  {
    id: "r_wormEye",
    output: { id: "wormEye", count: 1 },
    inputs: [
      { id: "aetherCore", count: 2 },
      { id: "stone", count: 8 },
    ],
    requiresPower: "earth",
  },
  {
    id: "r_infernoAshes",
    output: { id: "infernoAshes", count: 1 },
    inputs: [
      { id: "aetherCore", count: 2 },
      { id: "coal", count: 6 },
    ],
    requiresPower: "fire",
  },
  {
    id: "r_calamityCore",
    output: { id: "calamityCore", count: 1 },
    inputs: [
      { id: "aetherCore", count: 3 },
      { id: "gold", count: 4 },
    ],
    requiresPower: "gravity",
  },
  {
    id: "r_paroxysmCloud",
    output: { id: "paroxysmCloud", count: 1 },
    inputs: [
      { id: "aetherCore", count: 2 },
      { id: "fiber", count: 6 },
    ],
    requiresPower: "air",
  },
  {
    id: "r_crystalBall",
    output: { id: "crystalBall", count: 1 },
    inputs: [
      { id: "aetherCore", count: 3 },
      { id: "aether", count: 6 },
    ],
    requiresPower: "foresight",
  },
];

export interface MobDef {
  id: string;
  name: string;
  color: string;
  glyph: string;
  maxHp: number;
  attack: number;
  xp: number;
  speed: number;
  minDepth: number; // tile row it starts appearing
  maxDepth?: number; // tile row it stops appearing (surface band when small)
  attackPatterns: string[]; // pattern ids for combat bullet phase
  drops: { id: string; count: number; chance: number }[];
  taunt: string;
  sprite?: string; // overworld pixel-art key (defaults to id)
  passive?: boolean; // wanders, never fights; killed on contact for a heal
  flying?: boolean; // ignores gravity; hovers and moves freely in the air
  // restrict a surface mob to one biome (desert / grass / icy). Omit to spawn
  // regardless of biome (passive animals, underground mobs).
  biome?: "desert" | "grass" | "icy";
  boss?: boolean;
  bossKind?: string; // unique combat behaviour id
  element?: PowerId;
}

export const MOBS: Record<string, MobDef> = {
  slime: {
    id: "slime",
    name: "Murk Slime",
    color: "#6ad36a",
    glyph: "◓",
    maxHp: 28,
    attack: 6,
    xp: 14,
    speed: 0.6,
    minDepth: 0,
    maxDepth: 8, // surface-dweller only
    biome: "grass", // grassland's hostile surface mob
    attackPatterns: ["rain", "bounce"],
    drops: [{ id: "fiber", count: 2, chance: 0.8 }],
    taunt: "The slime jiggles menacingly.",
    sprite: "slime",
  },

  // ---- biome-specific hostile surface mobs ----
  scorpion: {
    id: "scorpion",
    name: "Sand Stalker",
    color: "#d8a23a",
    glyph: "ⵙ",
    maxHp: 30,
    attack: 7,
    xp: 16,
    speed: 1.0,
    minDepth: 0,
    maxDepth: 8,
    biome: "desert", // the desert's hostile surface mob
    attackPatterns: ["homing", "rain"],
    drops: [
      { id: "sand", count: 2, chance: 0.8 },
      { id: "fiber", count: 1, chance: 0.4 },
    ],
    taunt: "The scorpion's tail curls to strike.",
    sprite: "scorpion",
  },
  iceWolf: {
    id: "iceWolf",
    name: "Frost Wolf",
    color: "#bfe6f2",
    glyph: "ϟ",
    maxHp: 34,
    attack: 8,
    xp: 18,
    speed: 1.2,
    minDepth: 0,
    maxDepth: 8,
    biome: "icy", // the icy biome's hostile surface mob
    attackPatterns: ["swoop", "bounce"],
    drops: [
      { id: "fiber", count: 2, chance: 0.7 },
      { id: "dirt", count: 1, chance: 0.4 },
    ],
    taunt: "The frost wolf bares its frozen fangs.",
    sprite: "iceWolf",
  },

  // ---- passive surface animals (killed on contact: +5 HP, +5 ENERGY) ----
  chicken: {
    id: "chicken",
    name: "Chicken",
    color: "#f4f4ec",
    glyph: "ʚ",
    maxHp: 8,
    attack: 0,
    xp: 0,
    speed: 0.5,
    minDepth: 0,
    maxDepth: 8,
    attackPatterns: [],
    drops: [],
    taunt: "",
    sprite: "chicken",
    passive: true,
  },
  pig: {
    id: "pig",
    name: "Pig",
    color: "#f2a6b8",
    glyph: "ᗩ",
    maxHp: 12,
    attack: 0,
    xp: 0,
    speed: 0.4,
    minDepth: 0,
    maxDepth: 8,
    attackPatterns: [],
    drops: [],
    taunt: "",
    sprite: "pig",
    passive: true,
  },
  cow: {
    id: "cow",
    name: "Cow",
    color: "#dcdcdc",
    glyph: "ᗧ",
    maxHp: 16,
    attack: 0,
    xp: 0,
    speed: 0.35,
    minDepth: 0,
    maxDepth: 8,
    attackPatterns: [],
    drops: [],
    taunt: "",
    sprite: "cow",
    passive: true,
  },
  bird: {
    id: "bird",
    name: "Bird",
    color: "#5aaee0",
    glyph: "ᕗ",
    maxHp: 6,
    attack: 0,
    xp: 0,
    speed: 0.7,
    minDepth: 0,
    maxDepth: 8,
    attackPatterns: [],
    drops: [],
    taunt: "",
    sprite: "bird",
    passive: true,
    flying: true,
  },
  bat: {
    id: "bat",
    name: "Cave Bat",
    color: "#9a7ad9",
    glyph: "︿",
    maxHp: 22,
    attack: 8,
    xp: 16,
    speed: 1.2,
    minDepth: 60,
    attackPatterns: ["swoop", "spiral"],
    drops: [
      { id: "fiber", count: 1, chance: 0.6 },
      { id: "coal", count: 1, chance: 0.4 },
    ],
    taunt: "The bat screeches from the dark.",
    sprite: "bat",
    flying: true,
  },
  golem: {
    id: "golem",
    name: "Stone Golem",
    color: "#9aa0ac",
    glyph: "◙",
    maxHp: 60,
    attack: 12,
    xp: 34,
    speed: 0.4,
    minDepth: 80,
    attackPatterns: ["slam", "rain", "wall"],
    drops: [
      { id: "stone", count: 4, chance: 1 },
      { id: "iron", count: 2, chance: 0.5 },
    ],
    taunt: "The golem grinds awake.",
    sprite: "golem",
  },
  wraith: {
    id: "wraith",
    name: "Aether Wraith",
    color: "#c08bff",
    glyph: "ψ",
    maxHp: 80,
    attack: 16,
    xp: 50,
    speed: 1.0,
    minDepth: 110,
    attackPatterns: ["spiral", "wall", "homing"],
    drops: [
      { id: "aether", count: 2, chance: 0.9 },
      { id: "gold", count: 2, chance: 0.5 },
    ],
    taunt: "The wraith warps the air around you.",
    sprite: "wraith",
  },
  warden: {
    id: "warden",
    name: "Deep Warden",
    color: "#ff6a3a",
    glyph: "Ω",
    maxHp: 130,
    attack: 22,
    xp: 90,
    speed: 0.8,
    minDepth: 135,
    attackPatterns: ["slam", "homing", "wall", "spiral"],
    drops: [
      { id: "aether", count: 4, chance: 1 },
      { id: "gold", count: 4, chance: 0.8 },
    ],
    taunt: "The Deep Warden judges your worth.",
    sprite: "warden",
  },

  // ---- new underground horrors ----
  zombie: {
    id: "zombie",
    name: "Rotting Zombie",
    color: "#6a9a4a",
    glyph: "☣",
    maxHp: 44,
    attack: 9,
    xp: 22,
    speed: 0.5,
    minDepth: 14,
    attackPatterns: ["slam", "rain"],
    drops: [
      { id: "fiber", count: 1, chance: 0.6 },
      { id: "coal", count: 1, chance: 0.3 },
    ],
    taunt: "The zombie moans and lurches closer.",
    sprite: "zombie",
  },
  skeleton: {
    id: "skeleton",
    name: "Rattling Skeleton",
    color: "#e8e8dc",
    glyph: "ǂ",
    maxHp: 52,
    attack: 11,
    xp: 28,
    speed: 0.7,
    minDepth: 30,
    attackPatterns: ["wall", "rain", "homing"],
    drops: [
      { id: "coal", count: 1, chance: 0.5 },
      { id: "iron", count: 1, chance: 0.35 },
    ],
    taunt: "The skeleton clacks its jaw at you.",
    sprite: "skeleton",
  },
  werewolf: {
    id: "werewolf",
    name: "Feral Werewolf",
    color: "#6a5236",
    glyph: "Ѡ",
    maxHp: 76,
    attack: 14,
    xp: 42,
    speed: 1.4,
    minDepth: 50,
    attackPatterns: ["swoop", "bounce", "slam"],
    drops: [
      { id: "fiber", count: 2, chance: 0.7 },
      { id: "iron", count: 1, chance: 0.4 },
    ],
    taunt: "The werewolf snarls, fur bristling.",
    sprite: "werewolf",
  },
  nosferatu: {
    id: "nosferatu",
    name: "Vampire",
    color: "#7a2238",
    glyph: "Ѵ",
    maxHp: 92,
    attack: 15,
    xp: 56,
    speed: 1.1,
    minDepth: 70,
    attackPatterns: ["swoop", "spiral", "homing"],
    drops: [
      { id: "iron", count: 1, chance: 0.5 },
      { id: "gold", count: 1, chance: 0.4 },
      { id: "aether", count: 1, chance: 0.2 },
    ],
    taunt: "The vampire smiles, fangs glinting.",
    sprite: "nosferatu",
  },

  // ---- bosses (summoned via items) ----
  demon: {
    id: "demon",
    name: "Ancient Demon",
    color: "#d4d4dc",
    glyph: "☠",
    maxHp: 500,
    attack: 18,
    xp: 300,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "demonEdge", count: 1, chance: 1 },
      { id: "demonPlate", count: 1, chance: 1 },
      { id: "aetherCore", count: 2, chance: 1 },
    ],
    taunt: "The Ancient Demon raises a colossal blade.",
    boss: true,
    bossKind: "demon",
    element: "cutting",
  },
  vampire: {
    id: "vampire",
    name: "Flying Vampire",
    color: "#c4263a",
    glyph: "✜",
    maxHp: 600,
    attack: 12,
    xp: 320,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "sanguineFang", count: 1, chance: 1 },
      { id: "vampShroud", count: 1, chance: 1 },
      { id: "aetherCore", count: 2, chance: 1 },
    ],
    taunt: "The Vampire bares dripping fangs.",
    boss: true,
    bossKind: "vampire",
    element: "blood",
  },
  hydro: {
    id: "hydro",
    name: "Hydrokinetic Snake",
    color: "#3a9fd9",
    glyph: "≈",
    maxHp: 400,
    attack: 8,
    xp: 280,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "tideTrident", count: 1, chance: 1 },
      { id: "abyssalScales", count: 1, chance: 1 },
      { id: "aetherCore", count: 2, chance: 1 },
    ],
    taunt: "The Snake coils, flooding the arena.",
    boss: true,
    bossKind: "hydro",
    element: "water",
  },
  worm: {
    id: "worm",
    name: "Monstrous Worm",
    color: "#9a6a3c",
    glyph: "◉",
    maxHp: 250,
    attack: 16,
    xp: 240,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "wyrmMaul", count: 1, chance: 1 },
      { id: "carapaceMail", count: 1, chance: 1 },
      { id: "aetherCore", count: 2, chance: 1 },
    ],
    taunt: "The Worm burrows, dragging your steps down.",
    boss: true,
    bossKind: "worm",
    element: "earth",
  },
  inferno: {
    id: "inferno",
    name: "Inferno Phantom",
    color: "#ff5a36",
    glyph: "✷",
    maxHp: 450,
    attack: 6,
    xp: 300,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "cinderbrand", count: 1, chance: 1 },
      { id: "emberMail", count: 1, chance: 1 },
      { id: "aetherCore", count: 2, chance: 1 },
    ],
    taunt: "The Phantom ignites the air.",
    boss: true,
    bossKind: "inferno",
    element: "fire",
  },
  gravity: {
    id: "gravity",
    name: "Centripetal Calamity",
    color: "#7d4fff",
    glyph: "◍",
    maxHp: 500,
    attack: 25,
    xp: 320,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "singularityBlade", count: 1, chance: 1 },
      { id: "voidPlate", count: 1, chance: 1 },
      { id: "aetherCore", count: 2, chance: 1 },
    ],
    taunt: "Gravity bends toward the walls.",
    boss: true,
    bossKind: "gravity",
    element: "gravity",
  },
  aero: {
    id: "aero",
    name: "Aerodynamic Paroxysm",
    color: "#bfe3ff",
    glyph: "≋",
    maxHp: 350,
    attack: 3,
    xp: 260,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "galewing", count: 1, chance: 1 },
      { id: "zephyrCloak", count: 1, chance: 1 },
      { id: "aetherCore", count: 2, chance: 1 },
    ],
    taunt: "A storm of cutting gusts gathers.",
    boss: true,
    bossKind: "aero",
    element: "air",
  },
  genie: {
    id: "genie",
    name: "Genie of the Ball",
    color: "#ffe066",
    glyph: "◎",
    maxHp: 150,
    attack: 20,
    xp: 220,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "wishbreaker", count: 1, chance: 1 },
      { id: "oracleRobe", count: 1, chance: 1 },
      { id: "aetherCore", count: 2, chance: 1 },
    ],
    taunt: "A great eye opens at the center.",
    boss: true,
    bossKind: "genie",
    element: "foresight",
  },

  // ---- TEMPLE GUARDIANS (super-bosses, found inside underground temples) ----
  // Far stronger than the craftable bosses, each with a unique combat mechanic.
  titan: {
    id: "titan",
    name: "Earthen Colossus",
    color: "#b98a4a",
    glyph: "▲",
    maxHp: 850,
    attack: 22,
    xp: 700,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "aetherCore", count: 4, chance: 1 },
      { id: "diamond", count: 2, chance: 1 },
      { id: "gold", count: 4, chance: 1 },
    ],
    taunt: "The Colossus rises — stand in the safe ground or be crushed.",
    boss: true,
    bossKind: "titan",
    element: "earth",
  },
  lich: {
    id: "lich",
    name: "Cursed Lich",
    color: "#9a6ad6",
    glyph: "✟",
    maxHp: 800,
    attack: 17,
    xp: 720,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "aetherCore", count: 4, chance: 1 },
      { id: "onyx", count: 2, chance: 1 },
      { id: "ruby", count: 2, chance: 1 },
    ],
    taunt: "The Lich curses your very sense of direction.",
    boss: true,
    bossKind: "lich",
    element: "blood",
  },
  leviathan: {
    id: "leviathan",
    name: "Storm Leviathan",
    color: "#5fc7ff",
    glyph: "≈",
    maxHp: 780,
    attack: 19,
    xp: 740,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "aetherCore", count: 4, chance: 1 },
      { id: "emerald", count: 2, chance: 1 },
      { id: "diamond", count: 2, chance: 1 },
    ],
    taunt: "Winds tear the chamber as lightning gathers.",
    boss: true,
    bossKind: "leviathan",
    element: "air",
  },
  eclipse: {
    id: "eclipse",
    name: "Eclipse Sovereign",
    color: "#c08bff",
    glyph: "◐",
    maxHp: 950,
    attack: 24,
    xp: 800,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "aetherCore", count: 5, chance: 1 },
      { id: "diamond", count: 3, chance: 1 },
      { id: "onyx", count: 2, chance: 1 },
    ],
    taunt: "A singularity opens; the walls begin to close.",
    boss: true,
    bossKind: "eclipse",
    element: "foresight",
  },

  // ---- FINAL BOSS (one per world, sealed in the great Void Temple) ----
  // Two-phase fight: rains a horde of minions, then a relentless 500hp duel that
  // unleashes three random non-projectile hazards every turn and dodges half of
  // the player's attacks.
  calamity: {
    id: "calamity",
    name: "Aether Calamity",
    color: "#ff5ad0",
    glyph: "✶",
    maxHp: 500,
    attack: 26,
    xp: 1500,
    speed: 0,
    minDepth: 9999,
    attackPatterns: [],
    drops: [
      { id: "aetherCore", count: 8, chance: 1 },
      { id: "diamond", count: 4, chance: 1 },
      { id: "ruby", count: 3, chance: 1 },
      { id: "emerald", count: 3, chance: 1 },
      { id: "gold", count: 6, chance: 1 },
    ],
    taunt: "The Calamity descends — first its horde, then its wrath.",
    boss: true,
    bossKind: "calamity",
  },
};

export function emptyInventory() {
  return [{ id: "torch", count: 5 }];
}

// Materials sold by village merchants for coins (earned from killing mobs).
export interface ShopEntry {
  id: string;
  price: number;
}

// Master list of everything a village merchant might sell. Each villager rolls a
// random 8-item subset of this catalog at world generation.
export const SHOP_CATALOG: ShopEntry[] = [
  { id: "plank", price: 2 },
  { id: "wood", price: 3 },
  { id: "dirt", price: 1 },
  { id: "stone", price: 2 },
  { id: "sand", price: 2 },
  { id: "fiber", price: 3 },
  { id: "torch", price: 4 },
  { id: "coal", price: 6 },
  { id: "iron", price: 12 },
  { id: "glass", price: 8 },
  { id: "onyx", price: 40 },
  { id: "emerald", price: 40 },
  { id: "ruby", price: 40 },
  { id: "diamond", price: 40 },
  { id: "aether", price: 90 }, // Aether Shard — costs a lot more
  { id: "aetherCore", price: 220 }, // Aether Core — costs a super lot
];

// Roll a random 8-item subset of the catalog for one villager's trade menu.
export function rollShopStock(rng: () => number): ShopEntry[] {
  const pool = SHOP_CATALOG.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 8);
}

// ---- buried treasure chests ----
// Loot is themed to the biome the chest is buried under. Each entry rolls
// independently; `chance` is the probability it appears, then a random count
// between min and max is granted. A couple of common entries keep every chest
// rewarding, with rarer high-value gems/cores at the bottom of each list.
export interface ChestLootEntry {
  id: string;
  min: number;
  max: number;
  chance: number;
}

export type ChestBiome = "desert" | "grass" | "icy";

export const CHEST_LOOT: Record<ChestBiome, ChestLootEntry[]> = {
  // Desert caches: sun-baked riches - sand, gold, glass, fiery gems.
  desert: [
    { id: "sand", min: 6, max: 14, chance: 0.9 },
    { id: "gold", min: 2, max: 5, chance: 0.7 },
    { id: "glass", min: 2, max: 6, chance: 0.55 },
    { id: "coal", min: 2, max: 5, chance: 0.5 },
    { id: "onyx", min: 1, max: 2, chance: 0.3 },
    { id: "ruby", min: 1, max: 2, chance: 0.22 },
    { id: "aetherCore", min: 1, max: 1, chance: 0.1 },
  ],
  // Grassland caches: woodland stores - timber, iron, lush emeralds, potions.
  grass: [
    { id: "wood", min: 5, max: 12, chance: 0.85 },
    { id: "plank", min: 4, max: 10, chance: 0.6 },
    { id: "iron", min: 2, max: 5, chance: 0.65 },
    { id: "fiber", min: 4, max: 10, chance: 0.55 },
    { id: "potion", min: 1, max: 2, chance: 0.4 },
    { id: "emerald", min: 1, max: 2, chance: 0.28 },
    { id: "aetherCore", min: 1, max: 1, chance: 0.1 },
  ],
  // Icy caches: frozen vaults - ice-clear glass, hardy iron, brilliant diamond.
  icy: [
    { id: "dirt", min: 6, max: 14, chance: 0.85 },
    { id: "glass", min: 3, max: 8, chance: 0.6 },
    { id: "iron", min: 2, max: 5, chance: 0.6 },
    { id: "energyTonic", min: 1, max: 2, chance: 0.4 },
    { id: "aether", min: 1, max: 3, chance: 0.35 },
    { id: "diamond", min: 1, max: 2, chance: 0.24 },
    { id: "aetherCore", min: 1, max: 1, chance: 0.1 },
  ],
};

// Roll a chest's contents. Always returns at least one stack so no chest is
// ever empty (falls back to the biome's first, most-common entry).
export function rollChestLoot(
  biome: ChestBiome,
  rand: () => number = Math.random,
): { id: string; count: number }[] {
  const table = CHEST_LOOT[biome];
  const out: { id: string; count: number }[] = [];
  for (const e of table) {
    if (rand() < e.chance) {
      const count = e.min + Math.floor(rand() * (e.max - e.min + 1));
      out.push({ id: e.id, count });
    }
  }
  if (out.length === 0) {
    const e = table[0];
    out.push({ id: e.id, count: e.min });
  }
  return out;
}
