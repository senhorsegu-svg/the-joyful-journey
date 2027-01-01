import { Avatar } from "@/components/art/PlayerArt";
import { PackOpening } from "@/components/art/PackOpening";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { GameNav } from "@/components/game/GameNav";
import { Button } from "@/components/ui/button";
import {
  RECOVERY_COST,
  buyYouthPack,
  trainingsAvailable,
  trainYouth,
  recoverSquad,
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

  const box = "rounded-xl border border-primary/30 bg-card/85 p-4 backdrop-blur";
  const inner = "rounded-lg border border-border border-l-4 border-l-gold bg-background/60 p-3";

  return (
    <main className="stadium-bg min-h-screen bg-background px-4 py-4 md:px-8">
      <div className="mx-auto max-w-6xl space-y-4">
        <GameNav />
        {pack.length ? <PackOpening players={pack} onClose={() => setPack([])} /> : null}

        <section className={`${box} space-y-3`}>
          <div className="flex flex-wrap items-center gap-4">
            <span className="grid h-14 w-14 place-items-center rounded-lg border border-gold/50 bg-gold/10 text-2xl">
              🌱
            </span>
            <div className="mr-auto">
              <h1 className="font-display text-2xl font-black uppercase">Categoria de base</h1>
              <p className="text-sm text-muted-foreground">
                {PACK_SIZE} jovens por pacote · 75% base, 20% médio, 5% craque
              </p>
            </div>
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
              className="h-14 bg-gradient-to-b from-[#ffb31f] to-[#d98200] px-8 font-display text-base font-black uppercase text-[#1c1200] shadow-[0_0_30px_rgba(255,170,20,0.4)] hover:brightness-110"
            >
              🎁 Abrir pacote ({fmt(PACK_COST)})
            </Button>
          </div>
          {message ? <p className="text-sm text-gold">{message}</p> : null}
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Pacotes abertos", fmt(save.packsOpened ?? 0)],
              ["Treinos disponíveis", fmt(trainings)],
              ["Jovens até 21 anos", fmt(club.squad.filter((p) => p.age <= 21).length)],
              ["Estádio", `Nível ${club.stadiumLevel}`],
            ].map(([label, value]) => (
              <div key={label} className={inner}>
                <dt className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  {label}
                </dt>
                <dd className="font-display text-2xl font-black text-primary">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className={`${box} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold uppercase">Treino dos jovens</h2>
                <p className="text-xs text-muted-foreground">
                  Cada partida oficial libera um treino para até {TRAIN_SLOTS} jogadores
                </p>
              </div>
              <Button
                disabled={!trainings || coins < TRAIN_COST || !group.length}
                onClick={() => {
                  const res = trainYouth();
                  setMessage("error" in res ? res.error : `Evolução: ${res.report.join(", ")}`);
                }}
              >
                Treinar ({fmt(TRAIN_COST)})
              </Button>
            </div>
            <ul className="space-y-2">
              {group.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center gap-3 rounded-lg border border-border bg-background/60 p-2"
                >
                  <Avatar id={p.id} className="h-10 w-10 shrink-0 rounded-md bg-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{p.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {p.position} · {p.age} anos · potencial {potentialLabel(p)}
                    </span>
                  </span>
                  <span className="font-display text-xl font-black text-gold">{p.overall}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className={`${box} space-y-3 self-start`}>
            <h2 className="font-display font-bold uppercase">Infraestrutura</h2>
            <Button
              variant="outline"
              className="h-auto w-full flex-col py-3"
              disabled={coins < RECOVERY_COST}
              onClick={recoverSquad}
            >
              <span className="font-bold">⚡ Recuperação física</span>
              <span className="text-xs text-muted-foreground">{fmt(RECOVERY_COST)} moedas</span>
            </Button>
            <Button
              variant="outline"
              className="h-auto w-full flex-col py-3"
              disabled={coins < stadiumCost}
              onClick={upgradeStadium}
            >
              <span className="font-bold">🏟️ Ampliar estádio</span>
              <span className="text-xs text-muted-foreground">{fmt(stadiumCost)} moedas</span>
            </Button>
          </section>
        </div>
      </div>
    </main>
  );
}
