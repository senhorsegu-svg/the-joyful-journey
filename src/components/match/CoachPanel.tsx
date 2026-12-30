import { useState } from "react";

import { Button } from "@/components/ui/button";
import { spendCoins } from "@/lib/game/store";
import { advise, readMatch, subAdvice } from "@/utils/coach";
import { FORMATIONS_LIST } from "@/utils/formations";
import type { MatchSim } from "@/utils/matchEngine";

const COST = 10;

export function CoachPanel({
  sim,
  free,
  onFormation,
  onSub,
}: {
  sim: MatchSim;
  /** no treino o conselho não custa moedas */
  free: boolean;
  onFormation: (formation: string) => void;
  onSub: (outId: string, inId: string) => void;
}) {
  const subs = subAdvice(sim.home, sim.minute);
  const tired = [...sim.home.starters].sort((a, b) => a.stamina - b.stamina)[0];
  const [tips, setTips] = useState<{ minute: number; text: string[] } | null>(null);
  const [error, setError] = useState("");

  const ask = () => {
    if (!free) {
      const paid = spendCoins(COST, "TACTICAL_ASSISTANT", "Conselho do auxiliar na partida");
      if ("error" in paid) return setError(paid.error);
    }
    setError("");
    setTips({ minute: sim.minute, text: advise(sim) });
  };

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4 text-sm">
      <h2 className="font-display text-lg font-bold">Banco técnico</h2>
      <ul className="space-y-1 text-muted-foreground">
        {readMatch(sim).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className="space-y-2 border-t border-border pt-3">
        <p className="font-semibold">Substituições ({sim.home.subsUsed}/5) · auxílio grátis</p>
        {subs.map((tip) => (
          <div key={tip.out.id} className="flex items-center justify-between gap-2">
            <p>
              <b className={tip.when === "agora" ? "text-destructive" : "text-gold"}>
                {tip.when === "agora" ? "Troque agora" : "Prepare a troca"}
              </b>
              : sai {tip.out.name} ({Math.round(tip.out.stamina)}%), entra {tip.in.name} (
              {tip.in.position}, força {tip.in.overall})
            </p>
            <Button size="sm" disabled={sim.finished} onClick={() => onSub(tip.out.id, tip.in.id)}>
              Trocar
            </Button>
          </div>
        ))}
        {!subs.length && tired ? (
          <p className="text-muted-foreground">
            {sim.home.subsUsed >= 5
              ? "As cinco substituições já foram usadas."
              : `Ainda não é hora. O mais cansado é ${tired.name} (${Math.round(tired.stamina)}%); aviso quando um reserva da posição render mais.`}
          </p>
        ) : null}
      </div>
      <label className="flex items-center justify-between gap-2">
        Sua formação
        <select
          value={sim.home.formation ?? "4-4-2"}
          onChange={(e) => onFormation(e.target.value)}
          disabled={sim.finished}
          className="rounded-md border border-border bg-background px-2 py-1"
        >
          {FORMATIONS_LIST.map((id) => (
            <option key={id}>{id}</option>
          ))}
        </select>
      </label>
      <Button size="sm" variant="outline" onClick={ask} disabled={sim.finished}>
        Pedir conselho ao auxiliar {free ? "(grátis no treino)" : `(${COST} moedas)`}
      </Button>
      {error ? <p className="text-destructive">{error}</p> : null}
      {tips ? (
        <div>
          <p className="text-xs text-muted-foreground">Conselho aos {tips.minute}'</p>
          {tips.text.map((tip) => (
            <p key={tip}>{tip}</p>
          ))}
        </div>
      ) : null}
    </section>
  );
}
