import { useEffect, useState } from "react";
import { store } from "../game/store";
import { Sound } from "../game/sound";
import { PIXEL_FONT } from "../game/constants";

type Section = { title: string; lines: string[] };

const TUTORIAL: Section[] = [
  {
    title: "GETTING AROUND",
    lines: [
      "Move with A/D or arrow keys; jump with W, SPACE or UP.",
      "Left-click a nearby tile to mine it (or use a held item).",
      "Right-click to place a held block.",
      "The world is finite and split into three biomes: desert (left),",
      "grassland (center, where you spawn) and an icy region (right).",
      "Rain sweeps the grassland in spells; the icy region stays snowy.",
      "If you fall in battle you respawn back at the world spawn point.",
    ],
  },
  {
    title: "POWERS",
    lines: [
      "At world creation you pick ONE of eight elements: earth, fire,",
      "water, air, gravity, cutting, blood or foresight.",
      "Press G in the overworld to use your element's special ability",
      "(shared 15s cooldown) - e.g. Earth shatters blocks, Water glides",
      "you toward the cursor, Gravity flips the whole world upside-down.",
      "The bottom-left HUD shows when the ability is READY.",
    ],
  },
  {
    title: "GATHERING & CRAFTING",
    lines: [
      "Mine blocks to collect resources: wood, stone, dirt, sand, fiber,",
      "coal, iron, glass, gems and rare Aether from deep underground.",
      "Open your inventory to craft items from recipes - tools, torches,",
      "glass, teleport scrolls, boss-summon items and more.",
      "Place torches to scare mobs: they won't spawn near light and flee.",
    ],
  },
  {
    title: "UPGRADING POWERS",
    lines: [
      "Each power has 5 levels and its own power tree.",
      "Spend progress to upgrade - higher levels make BOTH your combat",
      "abilities and your overworld G-ability stronger (bigger area,",
      "longer duration, more charges, etc).",
    ],
  },
  {
    title: "MOBS & DROPS",
    lines: [
      "Hostile mobs roam the surface and underground (slimes up top;",
      "zombies, skeletons, werewolves and vampires below).",
      "Touching a hostile mob starts an interactive turn-based fight:",
      "time your strikes, then dodge the enemy's bullet-hell phase.",
      "Passive animals (chicken, pig, cow, bird) flee instead of fighting;",
      "catch one for +5 HP and +5 Energy. Birds and bats FLY - they hover",
      "and chase or flee through the air, not just along the ground.",
    ],
  },
  {
    title: "MONEY",
    lines: [
      "Defeating mobs earns coins, shown in the HUD.",
      "Every world has 5 villager houses with merchants.",
      "Walk up to a villager and press E to TRADE.",
      "Each merchant sells a different random 8-item menu of blocks,",
      "gems and rare Aether reagents - spend your coins to stock up.",
    ],
  },
  {
    title: "BOSSES",
    lines: [
      "There are 8 elemental bosses. Craft that boss's power-gated summon",
      "item (made with Aether Cores) and left-click it to begin the duel.",
      "Each boss has a unique bullet-hell pattern - learn it to survive.",
      "Bosses drop weapons and armor that boost attack, defense and your",
      "matching element's power, plus more Aether Cores.",
    ],
  },
  {
    title: "TREASURE CHESTS",
    lines: [
      "Buried chests are scattered deep underground - dig down to reach them.",
      "Left-click (mine) a chest to break it open and grab the loot.",
      "Loot is themed to the biome above the chest:",
      "- Desert: sand, gold, glass and fiery gems.",
      "- Grassland: timber, iron, emeralds and potions.",
      "- Icy: glass, iron, aether and brilliant diamonds.",
      "Every chest also has a small chance to hold an Aether Core.",
    ],
  },
  {
    title: "TEMPLES",
    lines: [
      "Dig deep to find 4 ancient temples, each guarding a unique super-boss",
      "far stronger than the craftable ones. Walk to the altar and press E to",
      "[E] CHALLENGE the guardian - no summon item needed.",
      "Each fight has its own twist, not just dodging bullets:",
      "- Titan: stand inside the safe circle before the quake erupts.",
      "- Lich: a curse inverts your controls and it heals each turn.",
      "- Leviathan: a rotating wind drags you into telegraphed projectiles.",
      "- Eclipse: it slams you into the walls - being pinned to a wall hurts.",
      "Beaten temples stay cleared. Their loot is the richest in the world.",
    ],
  },
  {
    title: "THE CALAMITY",
    lines: [
      "One oversized final temple is buried deepest of all, walled in dark",
      "void brick. Reach its altar and press [E] CHALLENGE THE CALAMITY.",
      "The fight has two phases:",
      "- First the Calamity hovers above and rains down a horde of minions;",
      "  strike to cut them down (watch the HORDE counter) - it is immune",
      "  until the whole horde falls.",
      "- Then it descends with 500 HP, dodges half your hits, and fires no",
      "  projectiles - instead it unleashes three different boss tricks each",
      "  turn (quakes, curses, wind, water, wall-slams). Stay sharp.",
    ],
  },
];

export default function MainMenu() {
  const [showTutorial, setShowTutorial] = useState(false);

  useEffect(() => {
    if (!showTutorial) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        Sound.select();
        setShowTutorial(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showTutorial]);

  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-8"
      style={{
        fontFamily: PIXEL_FONT,
        background: "radial-gradient(circle at 50% 20%, #2a1f4a, #0a0a16 70%)",
      }}
      onClick={() => Sound.init()}
    >
      <div className="flex flex-col items-center gap-3">
        <h1
          className="text-[#ffd166] text-center leading-relaxed"
          style={{ fontSize: 40, textShadow: "4px 4px 0 #7d3fcf" }}
        >
          AETHER
        </h1>
        <p className="text-white/80 text-[12px] tracking-[0.3em]">
          BY ZACHARY DIAMOND
        </p>
      </div>

      <div className="flex flex-col gap-3 w-64">
        {store.world && (
          <button
            onClick={() => {
              Sound.confirm();
              store.resumeWorld();
            }}
            className="border-4 border-[#ffd166] text-[#ffd166] text-[12px] py-4 hover-elevate active-elevate-2"
          >
            CONTINUE
          </button>
        )}
        <button
          onClick={() => {
            Sound.confirm();
            store.setScreen("create");
          }}
          className="border-4 border-white text-white text-[12px] py-4 hover-elevate active-elevate-2"
        >
          NEW WORLD
        </button>
        <button
          onClick={() => {
            Sound.confirm();
            setShowTutorial(true);
          }}
          className="border-4 border-[#7d3fcf] text-[#c9a6ff] text-[12px] py-4 hover-elevate active-elevate-2"
        >
          HOW TO PLAY
        </button>
      </div>

      <div className="absolute bottom-6 text-white/40 text-[8px] text-center leading-relaxed max-w-md px-4">
        <p>Mine, craft, and master an elemental power.</p>
        <p>Survive turn-based duels in the depths below.</p>
      </div>

      {showTutorial && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-black/80 p-4"
          onClick={() => {
            Sound.select();
            setShowTutorial(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tutorial-title"
            className="relative flex flex-col border-4 border-[#7d3fcf] bg-[#120c20] w-full max-w-2xl"
            style={{ maxHeight: "85vh" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-4 border-[#7d3fcf] px-5 py-4">
              <h2
                id="tutorial-title"
                className="text-[#ffd166] text-[16px]"
                style={{ textShadow: "2px 2px 0 #7d3fcf" }}
              >
                HOW TO PLAY
              </h2>
              <button
                onClick={() => {
                  Sound.select();
                  setShowTutorial(false);
                }}
                className="border-2 border-white/60 text-white/80 text-[10px] px-3 py-2 hover-elevate active-elevate-2"
              >
                CLOSE
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-4 flex flex-col gap-5">
              {TUTORIAL.map((s) => (
                <div key={s.title} className="flex flex-col gap-2">
                  <h3 className="text-[#c9a6ff] text-[11px]">{s.title}</h3>
                  {s.lines.map((line, i) => (
                    <p
                      key={i}
                      className="text-white/75 text-[9px] leading-relaxed"
                    >
                      {line}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
