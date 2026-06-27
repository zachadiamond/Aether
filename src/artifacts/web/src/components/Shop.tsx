import { store, useGame } from "../game/store";
import { ITEMS } from "../game/items";
import { PIXEL_FONT } from "../game/constants";
import { Sound } from "../game/sound";

export default function Shop() {
  const snap = useGame();

  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      style={{ fontFamily: PIXEL_FONT, background: "rgba(8,8,15,0.82)" }}
    >
      <div className="w-[440px] max-w-[92vw] bg-[#14141f] border-2 border-white/50 p-4 rounded-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="text-[12px] text-[#ffd166] tracking-widest">VILLAGE TRADER</div>
          <div className="text-[9px] text-[#ffd166]">COINS {snap.coins}</div>
        </div>
        <p className="text-[8px] text-white/60 mb-3 leading-relaxed">
          Coins are earned by defeating mobs. Spend them on materials below.
        </p>

        <div className="flex flex-col gap-1.5 max-h-[50vh] overflow-y-auto pr-1">
          {snap.shopStock.map((entry) => {
            const def = ITEMS[entry.id];
            if (!def) return null;
            const afford = snap.coins >= entry.price;
            return (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 border-2 border-white/20 bg-black/40 px-2 py-1.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="inline-block w-3.5 h-3.5 border border-white/40 shrink-0"
                    style={{ background: def.color }}
                  />
                  <span className="text-[8px] text-white truncate">{def.name}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[8px] text-[#ffd166] tabular-nums">{entry.price}c</span>
                  <button
                    disabled={!afford}
                    onClick={() => store.buyItem(entry.id, entry.price)}
                    className={`border-2 text-[8px] px-2 py-1 ${
                      afford
                        ? "border-white/70 text-white hover-elevate active-elevate-2"
                        : "border-white/20 text-white/30 cursor-not-allowed"
                    }`}
                  >
                    BUY
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex justify-end">
          <button
            onClick={() => {
              Sound.select();
              store.closeShop();
            }}
            className="border-2 border-white/70 text-white text-[9px] px-4 py-2 hover-elevate active-elevate-2"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
