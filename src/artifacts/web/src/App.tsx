import { useGame } from "./game/store";
import { store } from "./game/store";
import { PIXEL_FONT } from "./game/constants";
import { Sound } from "./game/sound";
import MainMenu from "./components/MainMenu";
import WorldCreation from "./components/WorldCreation";
import GameCanvas from "./components/GameCanvas";
import HUD from "./components/HUD";
import Combat from "./components/Combat";
import Shop from "./components/Shop";

function DeathScreen() {
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-6"
      style={{ fontFamily: PIXEL_FONT, background: "radial-gradient(circle at 50% 40%, #3a0a14, #08080f 70%)" }}
    >
      <h2 className="text-[#ff2e4d] text-[32px] tracking-widest" style={{ textShadow: "3px 3px 0 #000" }}>
        YOU DIED
      </h2>
      <p className="text-white/70 text-[10px]">The aether fades... but not forever.</p>
      <div className="flex gap-3">
        <button
          onClick={() => {
            Sound.confirm();
            store.respawn();
          }}
          className="border-2 border-white text-white text-[10px] px-6 py-3 hover-elevate active-elevate-2"
        >
          RESPAWN
        </button>
        <button
          onClick={() => {
            Sound.select();
            store.toMenu();
          }}
          className="border-2 border-white/60 text-white text-[10px] px-6 py-3 hover-elevate active-elevate-2"
        >
          MAIN MENU
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const snap = useGame();

  return (
    <div className="fixed inset-0 overflow-hidden bg-black">
      {snap.screen === "menu" && <MainMenu />}
      {snap.screen === "create" && <WorldCreation />}
      {(snap.screen === "overworld" || snap.screen === "combat" || snap.screen === "shop") && (
        <>
          <GameCanvas />
          {snap.screen === "overworld" && <HUD />}
          {snap.screen === "combat" && <Combat />}
          {snap.screen === "shop" && <Shop />}
        </>
      )}
      {snap.screen === "dead" && <DeathScreen />}
    </div>
  );
}
