import { traitOf } from "@/utils/traits";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import type { Player } from "@/lib/game/types";
import { potentialLabel } from "@/lib/game/youth";

import { Avatar, frameFor } from "./PlayerArt";

const LABELS = [
  ["VEL", "pace"],
  ["FIN", "finishing"],
  ["PAS", "passing"],
  ["DEF", "defending"],
  ["FIS", "physical"],
] as const;

/** Revela as cartas uma a uma; os jogadores já foram sorteados e salvos antes. */
export function PackOpening({ players, onClose }: { players: Player[]; onClose: () => void }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= players.length) return;
    const id = window.setTimeout(() => setShown(shown + 1), shown ? 1100 : 700);
    return () => window.clearTimeout(id);
  }, [shown, players.length]);
  const done = shown >= players.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Abertura do pacote"
      className="fixed inset-0 z-50 overflow-y-auto bg-[#060a1c] bg-cover bg-center"
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% 65%, rgba(157,77,255,0.45), transparent 60%), linear-gradient(rgba(6,10,28,0.55), rgba(6,10,28,0.8)), url(/landing/estadio.jpg)",
      }}
    >
      <svg
        aria-hidden
        viewBox="0 0 800 600"
        preserveAspectRatio="none"
        className="pointer-events-none fixed inset-0 h-full w-full motion-safe:animate-pulse"
      >
        {[
          "M400 600 L370 500 L395 430 L340 360 L355 300 L260 220",
          "M400 600 L445 520 L420 450 L500 380 L480 320 L600 210",
          "M0 470 L90 440 L140 480 L240 430 L300 455",
          "M800 430 L710 470 L660 420 L560 460 L510 430",
        ].map((d) => (
          <path
            key={d}
            d={d}
            fill="none"
            stroke="#c9a2ff"
            strokeWidth="2"
            opacity="0.55"
            style={{ filter: "drop-shadow(0 0 8px #9d4dff)" }}
          />
        ))}
      </svg>
      <div className="relative flex min-h-full flex-col items-center justify-center gap-8 px-4 py-8">
        <h2 className="font-display text-2xl font-black uppercase text-[#f0f4ff]">
          Novos talentos
        </h2>
        <div className="flex flex-wrap justify-center gap-5">
          {players.map((p, i) => {
            const open = i < shown;
            return (
              <div
                key={p.id}
                className={`w-44 rounded-2xl bg-gradient-to-b p-[3px] transition-all duration-500 ${open ? `${frameFor(p.overall)} scale-100 shadow-[0_0_45px_rgba(157,77,255,0.75)]` : "scale-90 from-[#6d28d9] to-[#1e1150] opacity-80"}`}
              >
                <div className="h-72 rounded-[13px] bg-[#0b0f26] p-3 text-center text-[#f0f4ff]">
                  {open ? (
                    <div className="animate-in zoom-in-75 fade-in duration-500">
                      <div className="flex items-start justify-between">
                        <p className="text-left font-display text-3xl font-black leading-none">
                          {p.overall}
                          <span className="block text-xs text-[#c7a2ff]">{p.position}</span>
                        </p>
                        <span className="text-[11px] font-bold uppercase text-[#c7a2ff]">
                          {p.tier}
                        </span>
                      </div>
                      <Avatar id={p.id} className="mx-auto -mt-6 h-24 w-24" />
                      <p className="truncate text-sm font-bold uppercase">{p.name}</p>
                      <p className="truncate text-xs font-bold text-[#c7a2ff]">
                        ★ {traitOf(p.position, p.id).label}
                      </p>
                      <p className="text-xs text-[#f0f4ff]/65">
                        {p.age} anos · potencial {potentialLabel(p)}
                      </p>
                      <dl className="mt-2 grid grid-cols-5 gap-1 border-t border-white/15 pt-2 text-xs">
                        {LABELS.map(([label, key]) => (
                          <div key={key}>
                            <dt className="text-[10px] text-[#9d4dff]">{label}</dt>
                            <dd className="font-bold tabular-nums">{p.attributes[key]}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ) : (
                    <p className="grid h-full place-items-center font-display text-5xl font-black text-[#9d4dff]">
                      ?
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <Button onClick={done ? onClose : () => setShown(players.length)}>
          {done ? "Levar para o elenco" : "Revelar tudo"}
        </Button>
      </div>
    </div>
  );
}
