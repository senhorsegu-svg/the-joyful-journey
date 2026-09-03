import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { AppShell } from "@/components/bingo/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/mais")({
  head: () => ({
    meta: [
      { title: "Mais — Bingo da Família" },
      { name: "description", content: "Configurações do evento, telão, cartelas e histórico de auditoria." },
      { property: "og:title", content: "Mais — Bingo da Família" },
      { property: "og:description", content: "Ajustes do bingo beneficente e atalhos do organizador." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MaisPage,
});

function MaisPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useSession();

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("settings").select("*").limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <AppShell title="Mais" subtitle={user?.email ?? "Organizador"}>
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">⚙️ Configurações do evento</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm text-muted-foreground">
            <p>
              Evento: <span className="font-medium text-foreground">{settings?.event_name ?? "—"}</span>
            </p>
            <p>
              Cartela:{" "}
              <span className="font-medium text-foreground">
                {settings?.ticket_price === undefined || settings?.ticket_price === null
                  ? "—"
                  : Number(settings.ticket_price).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
              </span>
            </p>
            <p>
              PIX: <span className="font-medium text-foreground">{settings?.pix_key ?? "—"}</span> (
              {settings?.pix_receiver_name ?? "—"})
            </p>
            <p>
              Critério de vitória:{" "}
              <span className="font-medium text-foreground">{settings?.win_criteria ?? "—"}</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Atalhos</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Button asChild variant="outline">
              <Link to="/painel">📺 Abrir telão público</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/vender">🎟️ Vender cartelas</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/clube">⚽ Projeto antigo (Football NFT)</Link>
            </Button>
          </CardContent>
        </Card>

        <Button variant="destructive" className="w-full" onClick={handleSignOut}>
          Sair
        </Button>
      </div>
    </AppShell>
  );
}
