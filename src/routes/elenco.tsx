import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { GameNav } from "@/components/game/GameNav";
import { PlayerCard } from "@/components/game/PlayerCard";
import { Button } from "@/components/ui/button";
import { useGame } from "@/lib/game/store";
import type { Position, Tier } from "@/lib/game/types";

export const Route = createFileRoute("/elenco")({
  head: () => ({
    meta: [
      { title: "Vitrine de Atletas — Football NFT" },
      {
        name: "description",
        content:
          "Explore a vitrine de atletas tokenizados do seu clube: raridade, atributos, forma física e valor de mercado.",
      },
      { property: "og:title", content: "Vitrine de Atletas — Football NFT" },
      {
        property: "og:description",
        content: "Coleção de atletas gerados proceduralmente com raridade base, médio e craque.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VitrinePage,
});

const POSITIONS: (Position | "TODOS")[] = ["TODOS", "GOL", "ZAG", "LAT", "MEI", "ATA"];
const TIERS: (Tier | "TODOS")[] = ["TODOS", "base", "medio", "craque"];

function VitrinePage() {
  const [save] = useGame();
  const [position, setPosition] = useState<Position | "TODOS">("TODOS");
  const [tier, setTier] = useState<Tier | "TODOS">("TODOS");

  const squad = save?.club.squad ?? [];
  const filtered = squad
    .filter((p) => (position === "TODOS" ? true : p.position === position))
    .filter((p) => (tier === "TODOS" ? true : p.tier === tier))
    .sort((a, b) => b.overall - a.overall);

  const totalValue = squad.reduce((sum, p) => sum + p.value, 0);

  return (
    <main className="min-h-screen bg-background px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl">
        <GameNav />

        <header className="mb-6">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Coleção</p>
          <h1 className="text-3xl font-bold text-foreground md:text-4xl">Vitrine de atletas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {squad.length} tokens · valor total {totalValue.toLocaleString("pt-BR")} moedas
          </p>
        </header>

        <div className="mb-6 flex flex-wrap gap-4">
          <div className="flex flex-wrap gap-1">
            {POSITIONS.map((p) => (
              <Button
                key={p}
                size="sm"
                variant={position === p ? "default" : "outline"}
                onClick={() => setPosition(p)}
              >
                {p}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {TIERS.map((t) => (
              <Button
                key={t}
                size="sm"
                variant={tier === t ? "default" : "outline"}
                onClick={() => setTier(t)}
              >
                {t}
              </Button>
            ))}
          </div>
        </div>

        {save === null ? (
          <p className="text-muted-foreground">Carregando coleção…</p>
        ) : filtered.length === 0 ? (
          <p className="text-muted-foreground">Nenhum atleta com esses filtros.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((p) => (
              <PlayerCard key={p.id} player={p} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
