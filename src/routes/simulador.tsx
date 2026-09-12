import { createFileRoute } from "@tanstack/react-router";

import { GameNav } from "@/components/game/GameNav";
import { CrossSimulator2D } from "@/components/match/CrossSimulator2D";

export const Route = createFileRoute("/simulador")({
  head: () => ({
    meta: [
      { title: "Simulador Tático 2D — Cruzamentos e Linha de Fundo" },
      {
        name: "description",
        content:
          "Simulador tático 2D em Canvas: condução pelo flanco, cruzamentos na área, infiltrações no primeiro e segundo pau e bola com altura simulada.",
      },
      { property: "og:title", content: "Simulador Tático 2D — Cruzamentos e Linha de Fundo" },
      {
        property: "og:description",
        content: "Alterne táticas de flanco, inversão de jogo e assista às jogadas de cruzamento em tempo real.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SimuladorPage,
});

function SimuladorPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <GameNav />
      <h1 className="mb-4 text-2xl font-bold">Simulador tático 2D</h1>
      <CrossSimulator2D />
    </main>
  );
}
