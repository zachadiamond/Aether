import { useState } from "react";
import { store, useGame } from "../game/store";
import { ITEMS, RECIPES } from "../game/items";
import { POWERS } from "../game/powers";
import { PIXEL_FONT } from "../game/constants";
import { Sound, isMuted, setMuted } from "../game/sound";
import PowerTree from "./PowerTree";
import type { ItemDef } from "../game/items";

// Label for the power(s) a piece of gear buffs: boss gear has one element,
// gemstone gear buffs two (shown as "EARTH/FIRE").
function gearElements(def: ItemDef): string {
  if (def.elements?.length) return def.elements.join("/");
  return def.element ?? "";
}

function Bar({ value, max, color, label }: { value: number; max: number; color: string; label: string }) {
  return (
    <div className="flex items-center gap-2 text-[8px] text-white">
      <span className="w-6">{label}</span>
      <div className="w-32 h-3 bg-black/80 border-2 border-white/70">
        <div className="h-full" style={{ width: `${Math.max(0, (value / max) * 100)}%`, background: color }} />
      </div>
      <span className="w-14 text-right tabular-nums">{Math.round(value)}/{max}</span>
    </div>
  );
}

export default function HUD() {
  const snap = useGame();
  const [panel, setPanel] = useState<null | "inv" | "craft" | "powers">(null);
  const [muted, setMutedState] = useState(isMuted());
  const [moveSlot, setMoveSlot] = useState<number | null>(null);

  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    setMutedState(m);
  };

  return (
    <div className="absolute inset-0 pointer-events-none" style={{ fontFamily: PIXEL_FONT }}>
      {/* Top-left stats */}
      <div className="absolute top-3 left-3 flex flex-col gap-1.5 bg-black/55 border-2 border-white/40 p-2 rounded-sm">
        <div className="text-[9px] text-[#ffd166] tracking-widest">{snap.meta.worldName}</div>
        <Bar value={snap.stats.hp} max={snap.stats.maxHp} color="#4dff7a" label="HP" />
        <Bar value={snap.stats.energy} max={snap.stats.maxEnergy} color="#4dd2ff" label="EN" />
        <Bar value={snap.stats.xp} max={snap.stats.xpToNext} color="#b06bff" label="XP" />
        <div className="flex justify-between text-[8px] text-white/80">
          <span>LV {snap.stats.level}</span>
          <span>KILLS {snap.killCount}</span>
        </div>
        <div className="text-[8px] text-[#ffd166]">COINS {snap.coins}</div>
      </div>

      {/* Top-right buttons */}
      <div className="absolute top-3 right-3 flex gap-2 pointer-events-auto">
        {snap.skillPoints > 0 && (
          <span className="text-[8px] text-[#ffd166] self-center animate-pulse">{snap.skillPoints} SP</span>
        )}
        {[
          { k: "inv" as const, label: "INV", badge: store.hasNewItems() },
          { k: "craft" as const, label: "CRAFT", badge: store.hasNewCraftable() },
          { k: "powers" as const, label: "POWERS", badge: store.hasPowerActions() },
        ].map((b) => (
          <button
            key={b.k}
            onClick={() => {
              Sound.select();
              const opening = panel !== b.k;
              setPanel(opening ? b.k : null);
              setMoveSlot(null);
              if (opening) {
                if (b.k === "inv") store.markItemsSeen();
                if (b.k === "craft") store.markRecipesSeen();
              }
            }}
            className="relative border-2 border-white/70 bg-black/55 text-white text-[8px] px-2 py-1.5 hover-elevate active-elevate-2"
          >
            {b.label}
            {b.badge && (
              <span className="absolute -top-2 -right-2 w-4 h-4 flex items-center justify-center bg-[#ff3b3b] text-white text-[8px] leading-none rounded-full border border-white animate-pulse">
                !
              </span>
            )}
          </button>
        ))}
        <button
          onClick={toggleMute}
          className="border-2 border-white/70 bg-black/55 text-white text-[8px] px-2 py-1.5 hover-elevate active-elevate-2"
        >
          {muted ? "MUTED" : "SND"}
        </button>
        <button
          onClick={() => {
            Sound.select();
            store.pauseToMenu();
          }}
          className="border-2 border-white/70 bg-black/55 text-white text-[8px] px-2 py-1.5 hover-elevate active-elevate-2"
        >
          MENU
        </button>
      </div>

      {/* Message toast */}
      {snap.message && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-black/70 border-2 border-white/50 px-4 py-2 text-[9px] text-white max-w-md text-center">
          {snap.message}
        </div>
      )}

      {/* Controls hint */}
      <div className="absolute bottom-20 left-3 text-[7px] text-white/50 leading-relaxed">
        <div>WASD / ARROWS — move &amp; jump</div>
        <div>LEFT CLICK — mine &nbsp; RIGHT CLICK — place</div>
        <div>1-9 / SCROLL — hotbar &nbsp; Q — delete held item</div>
      </div>

      {/* Held item name */}
      {(() => {
        const held = snap.inventory[snap.hotbarIndex];
        const heldDef = held ? ITEMS[held.id] : null;
        if (!heldDef) return null;
        return (
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 pointer-events-none">
            <span className="text-[9px]" style={{ color: heldDef.color }}>
              {heldDef.name}
            </span>
          </div>
        );
      })()}

      {/* Hotbar */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1 pointer-events-auto">
        {Array.from({ length: 9 }).map((_, i) => {
          const stack = snap.inventory[i];
          const def = stack ? ITEMS[stack.id] : null;
          return (
            <button
              key={i}
              onClick={() => {
                store.setHotbar(i);
                Sound.select();
              }}
              className="w-12 h-12 border-2 flex flex-col items-center justify-center relative"
              style={{
                borderColor: snap.hotbarIndex === i ? "#ffd166" : "rgba(255,255,255,0.4)",
                background: "rgba(0,0,0,0.55)",
              }}
            >
              {def && (
                <>
                  <span style={{ color: def.color, fontSize: 16 }}>{def.glyph}</span>
                  {stack!.count > 1 && (
                    <span className="absolute bottom-0 right-0.5 text-[8px] text-white">{stack!.count}</span>
                  )}
                </>
              )}
              <span className="absolute top-0 left-0.5 text-[6px] text-white/50">{i + 1}</span>
            </button>
          );
        })}
      </div>

      {/* Panels */}
      {panel && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-auto bg-black/50">
          <div className="bg-[#0c0c18] border-4 border-white/60 p-5 w-[560px] max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <span className="text-[12px] text-[#ffd166] tracking-widest">
                {panel === "inv" ? "INVENTORY" : panel === "craft" ? "CRAFTING" : "POWERS"}
              </span>
              <button
                onClick={() => {
                  Sound.select();
                  setPanel(null);
                }}
                className="border-2 border-white/70 text-white text-[9px] px-3 py-1.5 hover-elevate active-elevate-2"
              >
                X
              </button>
            </div>

            {panel === "inv" && (
              <>
                {/* Equipped gear */}
                <div className="grid grid-cols-2 gap-2 mb-3">
                  {(["weapon", "armor"] as const).map((slot) => {
                    const id = snap.equipment[slot];
                    const def = id ? ITEMS[id] : null;
                    return (
                      <div
                        key={slot}
                        className="flex items-center justify-between border-2 border-white/40 p-2 bg-black/40"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span style={{ color: def?.color ?? "#444", fontSize: 18 }}>{def?.glyph ?? "·"}</span>
                          <div className="flex flex-col min-w-0">
                            <span className="text-white/60 text-[7px] uppercase tracking-widest">{slot}</span>
                            <span className="text-white text-[8px] truncate">{def ? def.name : "Empty"}</span>
                            {def && (
                              <span className="text-[#4dff7a] text-[7px]">
                                {def.attackBonus ? `+${def.attackBonus} ATK ` : ""}
                                {def.defenseBonus ? `+${def.defenseBonus} DEF ` : ""}
                                {def.powerBonus ? `+${def.powerBonus} ${gearElements(def).toUpperCase()} PWR` : ""}
                              </span>
                            )}
                          </div>
                        </div>
                        {def && (
                          <button
                            onClick={() => store.unequip(slot)}
                            className="border-2 border-white/70 text-white text-[7px] px-2 py-1 hover-elevate active-elevate-2 shrink-0"
                          >
                            OFF
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[7px] text-white/70 mb-2">
                  <span>ATK {store.getAttack()}</span>
                  <span>DEF {store.getDefense()}</span>
                </div>

                <div className="text-white/50 text-[7px] mb-2">
                  Click an item, then click another slot to swap. Slots 1-9 are your hotbar.
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {snap.inventory.length === 0 && (
                    <div className="col-span-6 text-white/50 text-[9px] text-center py-6">
                      Empty. Go mine some blocks!
                    </div>
                  )}
                  {snap.inventory.map((s, i) => {
                    const def = ITEMS[s.id];
                    const selected = moveSlot === i;
                    return (
                      <button
                        key={i}
                        title={def?.name}
                        onClick={() => {
                          Sound.select();
                          if (moveSlot === null) {
                            setMoveSlot(i);
                          } else {
                            store.swapSlots(moveSlot, i);
                            setMoveSlot(null);
                          }
                        }}
                        className="aspect-square border-2 flex flex-col items-center justify-center relative bg-black/40 hover-elevate active-elevate-2"
                        style={{ borderColor: selected ? "#ffd166" : "rgba(255,255,255,0.3)" }}
                      >
                        <span style={{ color: def?.color, fontSize: 20 }}>{def?.glyph}</span>
                        <span className="absolute bottom-0 right-1 text-[8px] text-white">{s.count}</span>
                        {i < 9 && (
                          <span className="absolute top-0 left-0.5 text-[6px] text-white/50">{i + 1}</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Equippable items */}
                {(() => {
                  const gear = snap.inventory.filter((s) => ITEMS[s.id]?.equip);
                  if (gear.length === 0) return null;
                  return (
                    <div className="mt-4">
                      <div className="text-[#ffd166] text-[8px] tracking-widest mb-2">EQUIP GEAR</div>
                      <div className="flex flex-col gap-2">
                        {gear.map((s, gi) => {
                          const def = ITEMS[s.id];
                          return (
                            <div
                              key={`${s.id}-${gi}`}
                              className="flex items-center justify-between border-2 border-white/30 p-2 bg-black/40"
                            >
                              <div className="flex items-center gap-2">
                                <span style={{ color: def.color, fontSize: 16 }}>{def.glyph}</span>
                                <div className="flex flex-col">
                                  <span className="text-white text-[8px]">{def.name}</span>
                                  <span className="text-[#4dff7a] text-[7px]">
                                    {def.attackBonus ? `+${def.attackBonus} ATK ` : ""}
                                    {def.defenseBonus ? `+${def.defenseBonus} DEF ` : ""}
                                    {def.powerBonus ? `+${def.powerBonus} ${gearElements(def).toUpperCase()} PWR` : ""}
                                  </span>
                                </div>
                              </div>
                              <button
                                onClick={() => store.equipItem(s.id)}
                                className="border-2 border-white/70 text-white text-[8px] px-3 py-1.5 hover-elevate active-elevate-2"
                              >
                                EQUIP
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </>
            )}

            {panel === "craft" && (
              <div className="flex flex-col gap-2">
                {RECIPES.filter(
                  (r) => !r.requiresPower || store.getPowerLevel(r.requiresPower) > 0,
                ).map((r) => {
                  const out = ITEMS[r.output.id];
                  const can = store.canCraft(r);
                  return (
                    <div
                      key={r.id}
                      className="flex items-center justify-between border-2 border-white/30 p-2 bg-black/40"
                    >
                      <div className="flex items-center gap-2">
                        <span style={{ color: out.color, fontSize: 18 }}>{out.glyph}</span>
                        <div className="flex flex-col">
                          <span className="text-white text-[9px]">
                            {out.name} x{r.output.count}
                          </span>
                          <span className="text-white/50 text-[7px]">
                            {r.inputs
                              .map((i) => `${ITEMS[i.id].name} x${i.count} (${store.countItem(i.id)})`)
                              .join("  ")}
                          </span>
                        </div>
                      </div>
                      <button
                        disabled={!can}
                        onClick={() => store.craft(r)}
                        className="border-2 border-white/70 text-white text-[8px] px-3 py-1.5 hover-elevate active-elevate-2 disabled:opacity-30"
                      >
                        CRAFT
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {panel === "powers" && <PowerTree />}
          </div>
        </div>
      )}
    </div>
  );
}
