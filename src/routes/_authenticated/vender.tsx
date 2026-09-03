import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/bingo/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/vender")({
  head: () => ({
    meta: [
      { title: "Vender cartelas — Bingo da Família" },
      { name: "description", content: "Registre vendas de cartelas e confirme pagamentos em dinheiro ou PIX." },
      { property: "og:title", content: "Vender cartelas — Bingo da Família" },
      { property: "og:description", content: "Registro de vendas e confirmação de pagamentos do bingo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VenderPage,
});

function VenderPage() {
  return (
    <AppShell title="Vender" subtitle="Cartelas e pagamentos">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">🎟️ Venda de cartelas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Etapa seguinte: cadastro do participante, quantidade de cartelas, PIX e confirmação.</p>
          <p>As tabelas de vendas, pagamentos e cartelas já estão prontas no banco.</p>
        </CardContent>
      </Card>
    </AppShell>
  );
}
