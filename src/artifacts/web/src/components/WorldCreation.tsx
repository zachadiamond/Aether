import { useState } from "react";
import { store } from "../game/store";
import { POWER_LIST, type PowerId } from "../game/powers";
import { Sound } from "../game/sound";
import { PIXEL_FONT } from "../game/constants";

export default function WorldCreation() {
  const [name, setName] = useState("");
  const [seed, setSeed] = useState("");
  const [power, setPower] = useState<PowerId | null>(null);

  const selected = power ? POWER_LIST.find((p) => p.id === power)! : null;

  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-6 overflow-y-auto"
      style={{
        fontFamily: PIXEL_FONT,
        background: "radial-gradient(circle at 50% 15%, #1a1a33, #08080f 70%)",
      }}
    >
      <h2 className="text-[#ffd166] text-[18px] tracking-widest">CREATE YOUR WORLD</h2>

      <div className="flex flex-col gap-3 w-full max-w-md">
        <label className="text-white/70 text-[9px]">WORLD NAME</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New World"
          maxLength={20}
          className="bg-black border-2 border-white/50 text-white text-[10px] px-3 py-3 focus:border-[#ffd166] outline-none"
          style={{ fontFamily: PIXEL_FONT }}
        />
        <label className="text-white/70 text-[9px]">SEED (OPTIONAL)</label>
        <input
          value={seed}
          onChange={(e) => setSeed(e.target.value)}
          placeholder="random"
          maxLength={20}
          className="bg-black border-2 border-white/50 text-white text-[10px] px-3 py-3 focus:border-[#ffd166] outline-none"
          style={{ fontFamily: PIXEL_FONT }}
        />
      </div>

      <div className="w-full max-w-3xl">
        <div className="text-white/70 text-[9px] mb-2">CHOOSE YOUR POWER</div>
        <div className="grid grid-cols-4 gap-2">
          {POWER_LIST.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                Sound.select();
                setPower(p.id);
              }}
              className="border-2 p-2 flex flex-col items-center gap-1 hover-elevate active-elevate-2"
              style={{
                borderColor: power === p.id ? p.color : "rgba(255,255,255,0.25)",
                background: power === p.id ? `${p.color}22` : "transparent",
              }}
            >
              <span style={{ color: p.color, fontSize: 22 }}>{p.glyph}</span>
              <span className="text-white text-[8px]">{p.name}</span>
            </button>
          ))}
        </div>
      </div>

      {selected && (
        <div className="w-full max-w-3xl border-2 p-3" style={{ borderColor: selected.color }}>
          <div className="text-[10px] mb-1" style={{ color: selected.color }}>
            {selected.name} — {selected.tagline}
          </div>
          <div className="text-white/70 text-[8px] leading-relaxed mb-2">{selected.description}</div>
          <div className="text-white/50 text-[7px]">
            Starting ability: {selected.abilities[0].name} — {selected.abilities[0].desc}
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <button
          onClick={() => {
            Sound.select();
            store.setScreen("menu");
          }}
          className="border-2 border-white/60 text-white text-[10px] px-6 py-3 hover-elevate active-elevate-2"
        >
          BACK
        </button>
        <button
          disabled={!power}
          onClick={() => power && store.startNewWorld(name, seed, power)}
          className="border-2 border-[#ffd166] text-[#ffd166] text-[10px] px-6 py-3 hover-elevate active-elevate-2 disabled:opacity-30"
        >
          BEGIN
        </button>
      </div>
    </div>
  );
}
