import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { AppShell } from "@/components/bingo/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bingo da Família — Festa Junina Beneficente" },
      {
        name: "description",
        content:
          "Bingo da festa junina da família: compre sua cartela, acompanhe o sorteio ao vivo e ajude no tratamento da vovó.",
      },
      { property: "og:title", content: "Bingo da Família — Festa Junina Beneficente" },
      {
        property: "og:description",
        content: "Cartelas, sorteio ao vivo e telão do bingo em uma ação beneficente da família.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { user } = useSession();

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("settings").select("*").limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const price = settings?.ticket_price ?? null;

  return (
    <AppShell
      title="Início"
      subtitle={settings?.event_name ?? "Festa junina beneficente"}
      action={
        <Button asChild size="sm" variant={user ? "secondary" : "default"}>
          <Link to={user ? "/mais" : "/auth"}>{user ? "Painel admin" : "Entrar"}</Link>
        </Button>
      }
    >
      <div className="space-y-4">
        <Card className="border-primary/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">{settings?.event_name ?? "Bingo da Família"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Cada cartela custa{" "}
              <span className="font-semibold text-foreground">
                {price === null
                  ? "—"
                  : Number(price).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
              </span>{" "}
              e toda a arrecadação vai para o tratamento da vovó.
            </p>
            <p>
              Chave PIX:{" "}
              <span className="font-medium text-foreground">{settings?.pix_key ?? "a definir"}</span>
            </p>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Link
            to="/painel"
            className="rounded-2xl border border-border bg-card p-4 text-center shadow-sm transition-colors hover:border-primary"
          >
            <span aria-hidden className="text-2xl">
              📺
            </span>
            <p className="mt-1 text-sm font-semibold">Telão do bingo</p>
            <p className="text-xs text-muted-foreground">Números sorteados ao vivo</p>
          </Link>
          <Link
            to="/conferir"
            className="rounded-2xl border border-border bg-card p-4 text-center shadow-sm transition-colors hover:border-primary"
          >
            <span aria-hidden className="text-2xl">
              🔍
            </span>
            <p className="mt-1 text-sm font-semibold">Conferir cartela</p>
            <p className="text-xs text-muted-foreground">Valide um ganhador</p>
          </Link>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Como funciona</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>1. O organizador registra a venda e gera as cartelas.</p>
            <p>2. Cada cartela recebe um link próprio para abrir no celular.</p>
            <p>3. Os números sorteados aparecem no telão em tempo real.</p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
