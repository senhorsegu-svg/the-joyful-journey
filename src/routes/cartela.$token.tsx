import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { AppShell } from "@/components/bingo/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/cartela/$token")({
  head: () => ({
    meta: [
      { title: "Minha cartela — Bingo da Família" },
      {
        name: "description",
        content: "Abra sua cartela do bingo beneficente e acompanhe os números sorteados em tempo real.",
      },
      { property: "og:title", content: "Minha cartela — Bingo da Família" },
      { property: "og:description", content: "Cartela digital do bingo da festa junina beneficente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartelaPage,
});

type Cell = number | "FREE";

function CartelaPage() {
  const { token } = Route.useParams();
  const queryClient = useQueryClient();

  const { data: card, isLoading } = useQuery({
    queryKey: ["card", token],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cards")
        .select("card_number, participant_name, numbers_matrix, status")
        .eq("token_uuid", token)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: draws } = useQuery({
    queryKey: ["draws-all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("draws").select("drawn_number");
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel("cartela")
      .on("postgres_changes", { event: "*", schema: "public", table: "draws" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["draws-all"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const drawn = new Set((draws ?? []).map((d) => d.drawn_number));
  const matrix = (card?.numbers_matrix ?? null) as Cell[][] | null;

  return (
    <AppShell
      title={card ? `Cartela nº ${card.card_number}` : "Cartela"}
      subtitle={card?.participant_name ?? "Cartela do bingo"}
      hideNav
    >
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando cartela…</p>
      ) : !card ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Cartela não encontrada</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Confira o link recebido com o organizador do bingo.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              {card.participant_name} · {card.status}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-5 gap-1.5">
              {(matrix ?? []).flatMap((row, r) =>
                row.map((cell, c) => {
                  const free = cell === "FREE";
                  const hit = !free && drawn.has(Number(cell));
                  return (
                    <span
                      key={`${r}-${c}`}
                      className={
                        free
                          ? "flex aspect-square items-center justify-center rounded-xl bg-accent text-[10px] font-bold text-accent-foreground"
                          : hit
                            ? "flex aspect-square items-center justify-center rounded-xl bg-primary text-base font-bold text-primary-foreground"
                            : "flex aspect-square items-center justify-center rounded-xl bg-muted text-base font-semibold text-foreground"
                      }
                    >
                      {free ? "FREE" : cell}
                    </span>
                  );
                }),
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </AppShell>
  );
}
