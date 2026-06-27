import { store, useGame } from "../game/store";
import { POWER_LIST, unlockedAbilities } from "../game/powers";
import { Sound } from "../game/sound";

export default function PowerTree() {
  const snap = useGame();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-between text-[9px] text-white/80">
        <span>Spend skill points to deepen your mastery.</span>
        <span className="text-[#ffd166]">{snap.skillPoints} SP</span>
      </div>
      <div className="text-[8px] text-white/50 leading-relaxed">
        To LEARN a new power you need a Runebook (have {store.countItem("runebook")})
        and at least one maxed (Lv 5) power{store.hasMaxedPower() ? "" : " — none yet"}.
      </div>
      <div className="grid grid-cols-2 gap-2">
        {POWER_LIST.map((def) => {
          const level = store.getPowerLevel(def.id);
          const owned = level > 0;
          const active = snap.activePower === def.id;
          const maxed = level >= 5;
          const abilities = unlockedAbilities(def.id, level);
          return (
            <div
              key={def.id}
              className="border-2 p-2 flex flex-col gap-1.5 bg-black/40"
              style={{ borderColor: active ? def.color : "rgba(255,255,255,0.25)" }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px]" style={{ color: def.color }}>
                  {def.glyph} {def.name}
                </span>
                <span className="text-[8px] text-white/70">{owned ? `Lv ${level}/5` : "LOCKED"}</span>
              </div>
              <div className="text-[7px] text-white/50 leading-relaxed min-h-[28px]">{def.description}</div>
              {owned && (
                <div className="text-[7px] text-white/40">
                  Next: {abilities.length < 5 ? def.abilities[abilities.length].name : "Mastered"}
                </div>
              )}
              <div className="flex gap-1 mt-1">
                <button
                  disabled={owned ? snap.skillPoints <= 0 || maxed : !store.canLearnNewPower()}
                  onClick={() => (owned ? store.upgradePower(def.id) : store.learnPower(def.id))}
                  className="flex-1 border-2 border-white/60 text-white text-[8px] py-1.5 hover-elevate active-elevate-2 disabled:opacity-30"
                >
                  {owned ? (maxed ? "MAXED" : "UPGRADE") : "LEARN"}
                </button>
                {owned && !active && (
                  <button
                    onClick={() => {
                      Sound.select();
                      store.setActivePower(def.id);
                    }}
                    className="flex-1 border-2 border-white/60 text-white text-[8px] py-1.5 hover-elevate active-elevate-2"
                  >
                    EQUIP
                  </button>
                )}
                {active && (
                  <span className="flex-1 text-center text-[8px] py-1.5" style={{ color: def.color }}>
                    ACTIVE
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
