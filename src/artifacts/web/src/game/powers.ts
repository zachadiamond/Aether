export type PowerId =
  | "earth"
  | "fire"
  | "water"
  | "air"
  | "gravity"
  | "cutting"
  | "blood"
  | "foresight";

export interface PowerAbility {
  name: string;
  desc: string;
  energyCost: number;
  // base damage at this ability; scales with power level
  damage: number;
  unlockLevel: number; // power level required
  kind: "attack" | "heal" | "defense" | "utility";
}

export interface PowerDef {
  id: PowerId;
  name: string;
  color: string;
  glyph: string;
  tagline: string;
  description: string;
  abilities: PowerAbility[];
}

export const POWERS: Record<PowerId, PowerDef> = {
  earth: {
    id: "earth",
    name: "Earth",
    color: "#9a6a3c",
    glyph: "▲",
    tagline: "Unmovable and patient.",
    description: "Command stone and soil. High defense and crushing strikes.",
    abilities: [
      { name: "Rock Throw", desc: "Hurl a jagged boulder.", energyCost: 5, damage: 8, unlockLevel: 1, kind: "attack" },
      { name: "Stone Skin", desc: "Harden your body, reducing damage.", energyCost: 8, damage: 0, unlockLevel: 2, kind: "defense" },
      { name: "Tremor", desc: "Shatter the ground beneath the foe.", energyCost: 14, damage: 18, unlockLevel: 3, kind: "attack" },
      { name: "Mountain's Gift", desc: "Mend wounds with living earth.", energyCost: 12, damage: 20, unlockLevel: 4, kind: "heal" },
      { name: "Tectonic Wrath", desc: "Bury the enemy in a landslide.", energyCost: 24, damage: 38, unlockLevel: 5, kind: "attack" },
    ],
  },
  fire: {
    id: "fire",
    name: "Fire",
    color: "#ff5a36",
    glyph: "✦",
    tagline: "Burn brighter, burn first.",
    description: "Raw offense. Searing bursts that scale with fury.",
    abilities: [
      { name: "Ember Bolt", desc: "Flick a fast spark.", energyCost: 4, damage: 9, unlockLevel: 1, kind: "attack" },
      { name: "Fireball", desc: "A roaring sphere of flame.", energyCost: 9, damage: 16, unlockLevel: 2, kind: "attack" },
      { name: "Ignite", desc: "Set the foe ablaze for lingering harm.", energyCost: 12, damage: 22, unlockLevel: 3, kind: "attack" },
      { name: "Flame Ward", desc: "A wall of heat softens incoming blows.", energyCost: 10, damage: 0, unlockLevel: 4, kind: "defense" },
      { name: "Supernova", desc: "Unleash everything at once.", energyCost: 26, damage: 44, unlockLevel: 5, kind: "attack" },
    ],
  },
  water: {
    id: "water",
    name: "Water",
    color: "#3a9fd9",
    glyph: "≈",
    tagline: "Flow around every blade.",
    description: "Sustain and control. Heals and steady pressure.",
    abilities: [
      { name: "Water Jet", desc: "A piercing stream.", energyCost: 5, damage: 8, unlockLevel: 1, kind: "attack" },
      { name: "Soothing Tide", desc: "Wash away your wounds.", energyCost: 8, damage: 16, unlockLevel: 2, kind: "heal" },
      { name: "Whirlpool", desc: "Drag the foe under.", energyCost: 13, damage: 19, unlockLevel: 3, kind: "attack" },
      { name: "Mist Veil", desc: "Cloak yourself, reducing damage.", energyCost: 9, damage: 0, unlockLevel: 4, kind: "defense" },
      { name: "Tsunami", desc: "A drowning wall of water.", energyCost: 24, damage: 36, unlockLevel: 5, kind: "attack" },
    ],
  },
  air: {
    id: "air",
    name: "Air",
    color: "#bfe3ff",
    glyph: "≋",
    tagline: "Strike from everywhere.",
    description: "Speed and multi-hits. Cheap, relentless abilities.",
    abilities: [
      { name: "Gust", desc: "A cutting blade of wind.", energyCost: 3, damage: 7, unlockLevel: 1, kind: "attack" },
      { name: "Updraft", desc: "Restore energy on the breeze.", energyCost: 0, damage: 0, unlockLevel: 2, kind: "utility" },
      { name: "Tempest", desc: "A flurry of slicing winds.", energyCost: 11, damage: 20, unlockLevel: 3, kind: "attack" },
      { name: "Cyclone Guard", desc: "Spin a barrier of wind.", energyCost: 8, damage: 0, unlockLevel: 4, kind: "defense" },
      { name: "Hurricane", desc: "Tear the foe apart in the storm.", energyCost: 22, damage: 34, unlockLevel: 5, kind: "attack" },
    ],
  },
  gravity: {
    id: "gravity",
    name: "Gravity",
    color: "#7d4fff",
    glyph: "◍",
    tagline: "Bend the weight of the world.",
    description: "Crowd control and heavy slams that ignore defense.",
    abilities: [
      { name: "Pull", desc: "Yank the foe and bruise them.", energyCost: 5, damage: 8, unlockLevel: 1, kind: "attack" },
      { name: "Crush", desc: "Increase weight to deal true damage.", energyCost: 10, damage: 17, unlockLevel: 2, kind: "attack" },
      { name: "Singularity", desc: "Collapse space onto the enemy.", energyCost: 16, damage: 24, unlockLevel: 3, kind: "attack" },
      { name: "Levitate", desc: "Float above incoming attacks.", energyCost: 11, damage: 0, unlockLevel: 4, kind: "defense" },
      { name: "Event Horizon", desc: "Erase the foe from existence.", energyCost: 28, damage: 46, unlockLevel: 5, kind: "attack" },
    ],
  },
  cutting: {
    id: "cutting",
    name: "Cutting",
    color: "#d4d4dc",
    glyph: "✂",
    tagline: "One clean line.",
    description: "Precision blades with rising critical strikes.",
    abilities: [
      { name: "Slash", desc: "A quick precise cut.", energyCost: 4, damage: 10, unlockLevel: 1, kind: "attack" },
      { name: "Parry", desc: "Read the blow and turn it aside.", energyCost: 7, damage: 0, unlockLevel: 2, kind: "defense" },
      { name: "Cross Cut", desc: "Two intersecting slashes.", energyCost: 12, damage: 21, unlockLevel: 3, kind: "attack" },
      { name: "Bleed Edge", desc: "A wound that keeps cutting.", energyCost: 14, damage: 24, unlockLevel: 4, kind: "attack" },
      { name: "Thousand Cuts", desc: "An unseen storm of blades.", energyCost: 24, damage: 40, unlockLevel: 5, kind: "attack" },
    ],
  },
  blood: {
    id: "blood",
    name: "Blood",
    color: "#c4263a",
    glyph: "✜",
    tagline: "Power at a price.",
    description: "Lifesteal and sacrifice. Trade HP for devastating force.",
    abilities: [
      { name: "Lance", desc: "A spike of crimson.", energyCost: 4, damage: 9, unlockLevel: 1, kind: "attack" },
      { name: "Siphon", desc: "Drain the foe to heal yourself.", energyCost: 8, damage: 14, unlockLevel: 2, kind: "attack" },
      { name: "Hemorrhage", desc: "Burst the enemy from within.", energyCost: 13, damage: 22, unlockLevel: 3, kind: "attack" },
      { name: "Crimson Pact", desc: "Spend HP to refill your energy.", energyCost: 0, damage: 0, unlockLevel: 4, kind: "utility" },
      { name: "Sanguine End", desc: "Pay in blood for ruinous power.", energyCost: 18, damage: 50, unlockLevel: 5, kind: "attack" },
    ],
  },
  foresight: {
    id: "foresight",
    name: "Foresight",
    color: "#ffe066",
    glyph: "◉",
    tagline: "You already know.",
    description: "See attacks before they land. Evasion and exploited weakness.",
    abilities: [
      { name: "Mind Spike", desc: "Strike a known weak point.", energyCost: 4, damage: 9, unlockLevel: 1, kind: "attack" },
      { name: "Premonition", desc: "Foresee the next attack and brace.", energyCost: 6, damage: 0, unlockLevel: 2, kind: "defense" },
      { name: "Fate Bolt", desc: "An attack that cannot miss.", energyCost: 11, damage: 20, unlockLevel: 3, kind: "attack" },
      { name: "Clarity", desc: "Glimpse ahead to recover focus.", energyCost: 0, damage: 18, unlockLevel: 4, kind: "heal" },
      { name: "Doom Glimpse", desc: "Show the foe its own end.", energyCost: 22, damage: 38, unlockLevel: 5, kind: "attack" },
    ],
  },
};

export const POWER_LIST: PowerDef[] = Object.values(POWERS);

export function unlockedAbilities(id: PowerId, level: number): PowerAbility[] {
  return POWERS[id].abilities.filter((a) => a.unlockLevel <= level);
}

export function powerScale(level: number): number {
  // damage multiplier from power level
  return 1 + (level - 1) * 0.35;
}
