import { traitOf } from "@/utils/traits";
import { Avatar, frameFor } from "@/components/art/PlayerArt";
import { potentialLabel, salePrice } from "@/lib/game/youth";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { GameNav } from "@/components/game/GameNav";
import { Button } from "@/components/ui/button";
import { useGame } from "@/lib/game/store";
import type { Position, Tier } from "@/lib/game/types";

export const Route = createFileRoute("/elenco")({
  head: () => ({
    meta: [
      { title: "Elenco — O Comandante" },
      {
        name: "description",
        content:
          "Explore a vitrine de atletas tokenizados do seu clube: raridade, atributos, forma física e valor de mercado.",
      },
      { property: "og:title", content: "Elenco — O Comandante" },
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
    <main className="stadium-bg min-h-screen bg-background px-4 py-4 md:px-8 lg:h-dvh lg:overflow-hidden">
      <div className="mx-auto flex h-full max-w-6xl flex-col">
        <GameNav />

        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-black uppercase">Elenco</h1>
          <p className="mr-auto text-sm text-muted-foreground">
            {squad.length} atletas · {totalValue.toLocaleString("pt-BR")} moedas
          </p>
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
          <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2 pb-20 sm:grid-cols-3 md:grid-cols-4 lg:overflow-y-auto lg:pb-2 xl:grid-cols-6">
            {filtered.map((p) => (
              <Link
                key={p.id}
                to="/jogador/$id"
                params={{ id: p.id }}
                className={`rounded-xl bg-gradient-to-b p-[2px] transition hover:brightness-125 ${frameFor(p.overall)}`}
              >
                <span className="block rounded-[10px] bg-[#0b0f26] p-2">
                  <span className="flex items-start justify-between">
                    <span className="font-display text-xl font-black leading-none">
                      {p.overall}
                      <span className="block text-[10px] text-[#c7a2ff]">{p.position}</span>
                    </span>
                    <Avatar id={p.id} className="h-11 w-11" />
                    <span className="text-right text-[10px] text-muted-foreground">
                      {p.age} anos
                      <span className="block">{Math.round(p.stamina)}%</span>
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-xs font-bold uppercase">{p.name}</span>
                  <span className="block truncate text-[11px] font-bold text-[#c7a2ff]">
                    ★ {traitOf(p.position, p.id).label}
                  </span>
                  <span className="block truncate text-[10px] text-muted-foreground">
                    Potencial {potentialLabel(p)}
                  </span>
                  <span className="block text-[11px] font-bold text-gold">
                    {salePrice(p).toLocaleString("pt-BR")} moedas
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
