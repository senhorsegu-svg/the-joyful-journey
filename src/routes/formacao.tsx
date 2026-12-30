import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { GameNav } from "@/components/game/GameNav";
import { PlayerCard } from "@/components/game/PlayerCard";
import { Button } from "@/components/ui/button";
import {
  RECOVERY_COST,
  buyYouthPack,
  trainingsAvailable,
  trainYouth,
  recoverSquad,
  resetSave,
  upgradeStadium,
  useGame,
} from "@/lib/game/store";
import {
  PACK_COST,
  PACK_SIZE,
  potentialLabel,
  TRAIN_COST,
  TRAIN_SLOTS,
  trainees,
} from "@/lib/game/youth";
import type { Player } from "@/lib/game/types";

export const Route = createFileRoute("/formacao")({
  head: () => ({
    meta: [
      { title: "Centro de Formação — Football NFT" },
      {
        name: "description",
        content: "Pacotes de jovens, potencial e treino, com moeda interna.",
      },
      { property: "og:title", content: "Centro de Formação — Football NFT" },
      {
        property: "og:description",
        content: "Pacotes de jovens, treino e estádio com moeda interna simulada.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AcademyPage,
});

function AcademyPage() {
  const [save] = useGame();
  const [pack, setPack] = useState<Player[]>([]);
  const [message, setMessage] = useState("");

  if (!save) return <main className="min-h-screen bg-background p-8">Carregando a base…</main>;
  const { club } = save;
  const coins = club.coins;
  const stadiumCost = club.stadiumLevel * 8000;
  const trainings = trainingsAvailable(save);
  const group = trainees(club.squad);
  const fmt = (n: number) => n.toLocaleString("pt-BR");
  const panel = "space-y-3 rounded-lg border border-border bg-card p-4";

  return (
    <main className="min-h-screen bg-background px-4 py-4 md:px-8 md:py-8">
      <div className="mx-auto max-w-5xl space-y-4">
        <GameNav />
        <h1 className="font-display text-3xl font-bold">Categoria de base</h1>
        {message ? <p className="text-sm text-gold">{message}</p> : null}

        <section className={panel}>
          <h2 className="font-display text-lg font-bold">Pacote de jovens</h2>
          <p className="text-sm text-muted-foreground">
            {PACK_SIZE} jogadores de 16 a 21 anos. Chance em cada um: 75% base (força 40–62), 20%
            médio (63–76), 5% craque (77–92).
          </p>
          <Button
            disabled={coins < PACK_COST}
            onClick={() => {
              const res = buyYouthPack();
              if ("error" in res) setMessage(res.error);
              else {
                setPack(res.players);
                setMessage("");
              }
            }}
          >
            Abrir pacote ({fmt(PACK_COST)})
          </Button>
          {pack.length ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {pack.map((p) => (
                <PlayerCard key={p.id} player={p} />
              ))}
            </div>
          ) : null}
        </section>

        <section className={panel}>
          <h2 className="font-display text-lg font-bold">Treino</h2>
          <p className="text-sm text-muted-foreground">
            Cada partida oficial libera um treino para até {TRAIN_SLOTS} jovens (até 25 anos).
            Disponíveis: {trainings}.
          </p>
          <ul className="divide-y divide-border text-sm">
            {group.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-2">
                <span>
                  {p.name} · {p.position} · {p.age} anos
                </span>
                <span className="shrink-0 tabular-nums">
                  <b>{p.overall}</b> · potencial {potentialLabel(p)}
                </span>
              </li>
            ))}
          </ul>
          <Button
            disabled={!trainings || coins < TRAIN_COST || !group.length}
            onClick={() => {
              const res = trainYouth();
              setMessage("error" in res ? res.error : `Evolução: ${res.report.join(", ")}`);
            }}
          >
            Treinar ({fmt(TRAIN_COST)})
          </Button>
        </section>

        <section className={panel}>
          <h2 className="font-display text-lg font-bold">Infraestrutura</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={coins < RECOVERY_COST} onClick={recoverSquad}>
              Recuperação física ({fmt(RECOVERY_COST)})
            </Button>
            <Button variant="outline" disabled={coins < stadiumCost} onClick={upgradeStadium}>
              Upgrade de estádio nível {club.stadiumLevel} ({fmt(stadiumCost)})
            </Button>
          </div>
        </section>

        <Button
          variant="ghost"
          className="text-destructive"
          onClick={() => {
            if (window.confirm("Apagar a carreira atual e começar outra?")) resetSave();
          }}
        >
          Reiniciar carreira
        </Button>
      </div>
    </main>
  );
}
