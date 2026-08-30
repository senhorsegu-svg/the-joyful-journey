import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { GameNav } from "@/components/game/GameNav";
import { PlayerCard } from "@/components/game/PlayerCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  RECOVERY_COST,
  SCOUT_COST,
  recoverSquad,
  resetSave,
  scoutPlayer,
  upgradeStadium,
  useGame,
} from "@/lib/game/store";
import type { Player } from "@/lib/game/types";

export const Route = createFileRoute("/formacao")({
  head: () => ({
    meta: [
      { title: "Centro de Formação — Football NFT" },
      {
        name: "description",
        content:
          "Revele jovens atletas no gacha do centro de formação: 75% base, 20% médio e 5% craque, pago em moeda interna.",
      },
      { property: "og:title", content: "Centro de Formação — Football NFT" },
      {
        property: "og:description",
        content: "Gacha de olheiros, recuperação física e upgrade de estádio com moeda interna simulada.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AcademyPage,
});

function AcademyPage() {
  const [save] = useGame();
  const [reveal, setReveal] = useState<Player | null>(null);
  const [error, setError] = useState<string | null>(null);

  const coins = save?.club.coins ?? 0;
  const stadiumCost = (save?.club.stadiumLevel ?? 1) * 8000;

  return (
    <main className="min-h-screen bg-background px-4 py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <GameNav />

        <header className="mb-6">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Categoria de base</p>
          <h1 className="text-3xl font-bold text-foreground md:text-4xl">Centro de formação</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Cada revelação queima {SCOUT_COST.toLocaleString("pt-BR")} moedas do seu caixa.
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Olheiro</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg border border-border py-2">
                  <p className="font-semibold text-foreground">75%</p>
                  <p className="text-muted-foreground">base</p>
                </div>
                <div className="rounded-lg border border-secondary py-2">
                  <p className="font-semibold text-foreground">20%</p>
                  <p className="text-muted-foreground">médio</p>
                </div>
                <div className="rounded-lg border border-primary py-2">
                  <p className="font-semibold text-foreground">5%</p>
                  <p className="text-muted-foreground">craque</p>
                </div>
              </div>
              <Button
                className="w-full"
                disabled={coins < SCOUT_COST}
                onClick={() => {
                  const res = scoutPlayer();
                  if ("error" in res) {
                    setError(res.error);
                    setReveal(null);
                  } else {
                    setError(null);
                    setReveal(res.player);
                  }
                }}
              >
                Revelar jovem ({SCOUT_COST.toLocaleString("pt-BR")})
              </Button>
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
              {reveal ? <PlayerCard player={reveal} /> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Infraestrutura e caixa</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Saldo atual: <span className="font-semibold text-foreground">{coins.toLocaleString("pt-BR")}</span> moedas
              </p>
              <Button
                variant="outline"
                className="w-full"
                disabled={coins < RECOVERY_COST}
                onClick={recoverSquad}
              >
                Recuperação física ({RECOVERY_COST.toLocaleString("pt-BR")})
              </Button>
              <Button
                variant="outline"
                className="w-full"
                disabled={coins < stadiumCost}
                onClick={upgradeStadium}
              >
                Upgrade de estádio ({stadiumCost.toLocaleString("pt-BR")})
              </Button>
              <p className="text-xs text-muted-foreground">
                Estádio nível {save?.club.stadiumLevel ?? 1} — cada nível aumenta a bilheteria por partida.
              </p>
              <Button variant="ghost" className="w-full" onClick={resetSave}>
                Reiniciar carreira
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
