import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import type { Player } from "@/lib/game/types";
import { loadPosture, POSTURES, savePosture } from "@/utils/coach";
import { loadSetup, loadSquad, saveSetup } from "@/utils/clubTactics";
import { FORMATIONS_LIST, getFormation } from "@/utils/formations";
import { POSTURE_OPTIONS, type MatchPosture } from "@/utils/matchEngine";

/** Mesma tática usada pela partida e pela aba Tática. */
export function TacticCard({ players }: { players: Player[] }) {
  const [state, setState] = useState<{ formation: string; posture: MatchPosture } | null>(null);
  useEffect(() => {
    setState({ formation: loadSetup(loadSquad(players)).formation, posture: loadPosture() });
  }, [players]);
  if (!state) return null;
  const select = "w-full rounded-md border border-border bg-background px-2 py-2";

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4 text-sm">
      <h2 className="font-display text-lg font-bold">Tática para o jogo</h2>
      <label className="block space-y-1">
        Postura
        <select
          className={select}
          value={state.posture}
          onChange={(e) => {
            const posture = POSTURES.find((p) => p === e.target.value) ?? "equilibrada";
            savePosture(posture);
            setState({ ...state, posture });
          }}
        >
          {POSTURE_OPTIONS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1">
        Formação
        <select
          className={select}
          value={state.formation}
          onChange={(e) => {
            const formation = getFormation(e.target.value).id;
            saveSetup({ ...loadSetup(loadSquad(players)), formation });
            setState({ ...state, formation });
          }}
        >
          {FORMATIONS_LIST.map((id) => (
            <option key={id}>{id}</option>
          ))}
        </select>
      </label>
      <Link to="/taticas" className="block text-primary hover:underline">
        Escalação, funções e instruções
      </Link>
    </section>
  );
}
