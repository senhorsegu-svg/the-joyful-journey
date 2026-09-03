import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/bingo/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/conferir")({
  head: () => ({
    meta: [
      { title: "Conferir cartela — Bingo da Família" },
      { name: "description", content: "Valide a cartela cantada conferindo os números sorteados da rodada." },
      { property: "og:title", content: "Conferir cartela — Bingo da Família" },
      { property: "og:description", content: "Conferência de cartelas e validação de ganhadores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ConferirPage,
});

function ConferirPage() {
  return (
    <AppShell title="Conferir" subtitle="Validação de ganhadores">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">🔍 Conferência</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Etapa seguinte: buscar pelo número da cartela e comparar com os números já sorteados.</p>
          <p>O critério de vitória vem das configurações do evento.</p>
        </CardContent>
      </Card>
    </AppShell>
  );
}
