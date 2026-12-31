import { useEffect, useState } from "react";

/** Cortina de entrada da partida. O jogo já está montado e parado por baixo. */
export function MatchLoading({ onDone }: { onDone: () => void }) {
  const [left, setLeft] = useState(3);
  useEffect(() => {
    if (left <= 0) return onDone();
    const id = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left, onDone]);

  return (
    <div
      role="status"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060a1c] bg-cover bg-center text-center"
      style={{
        backgroundImage:
          "linear-gradient(rgba(6,10,28,0.2), rgba(6,10,28,0.55)), url(/landing/estadio.jpg)",
      }}
    >
      <div className="relative grid h-44 w-44 place-items-center rounded-full border border-[#9d4dff]/40">
        <span className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,transparent_270deg,rgba(157,77,255,0.55))] motion-safe:animate-spin" />
        <span className="relative grid h-24 w-24 place-items-center rounded-full border border-[#9d4dff]/60 bg-[#140b35] text-4xl">
          ⚽
        </span>
      </div>
      <p className="mt-6 font-display text-3xl font-black text-[#c7a2ff] [text-shadow:0_0_24px_rgba(157,77,255,0.9)]">
        Preparando o adversário…
      </p>
      <p className="font-display text-6xl font-black text-[#9d4dff]">{left}s</p>
      <p className="mt-4 rounded-full bg-[#070b1f]/80 px-6 py-3 text-sm text-[#f0f4ff]">
        Aquecendo os times
      </p>
    </div>
  );
}
