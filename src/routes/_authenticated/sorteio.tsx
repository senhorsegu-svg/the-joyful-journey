import { createFileRoute, Link } from "@tanstack/react-router";

import { AppShell } from "@/components/bingo/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/sorteio")({
  head: () => ({
    meta: [
      { title: "Sorteio — Bingo da Família" },
      { name: "description", content: "Controle das rodadas e dos números sorteados do bingo beneficente." },
      { property: "og:title", content: "Sorteio — Bingo da Família" },
      { property: "og:description", content: "Abra rodadas e sorteie números com registro auditável." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SorteioPage,
});

function SorteioPage() {
  return (
    <AppShell
      title="Sorteio"
      subtitle="Controle das rodadas"
      action={
        <Button asChild size="sm" variant="secondary">
          <Link to="/painel">Telão</Link>
        </Button>
      }
    >
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">🎱 Mesa de sorteio</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Etapa seguinte: abrir rodada, sortear números de 1 a 75 e encerrar com o ganhador.</p>
          <p>As tabelas de rodadas, sorteios e ganhadores já estão prontas, com atualização ao vivo.</p>
        </CardContent>
      </Card>
    </AppShell>
  );
}
