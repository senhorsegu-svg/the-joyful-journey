import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { AppShell } from "@/components/bingo/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/painel")({
  head: () => ({
    meta: [
      { title: "Telão do Bingo — Bingo da Família" },
      {
        name: "description",
        content: "Acompanhe ao vivo os números sorteados do bingo da festa junina beneficente.",
      },
      { property: "og:title", content: "Telão do Bingo — Bingo da Família" },
      { property: "og:description", content: "Números sorteados ao vivo no telão do bingo beneficente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PainelPage,
});

function PainelPage() {
  const queryClient = useQueryClient();

  const { data: round } = useQuery({
    queryKey: ["current-round"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rounds")
        .select("*")
        .order("round_number", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const roundId = round?.id ?? null;

  const { data: draws } = useQuery({
    queryKey: ["draws", roundId],
    enabled: !!roundId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("draws")
        .select("drawn_number, draw_order")
        .eq("round_id", roundId!)
        .order("draw_order", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel("painel")
      .on("postgres_changes", { event: "*", schema: "public", table: "draws" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["draws"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "rounds" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["current-round"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const drawn = new Set((draws ?? []).map((d) => d.drawn_number));
  const last = draws?.at(-1)?.drawn_number ?? null;

  return (
    <AppShell
      title="Telão do Bingo"
      subtitle={round ? `Rodada ${round.round_number} — ${round.status}` : "Nenhuma rodada aberta"}
    >
      <div className="space-y-4">
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">Último número</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-center text-6xl font-black tabular-nums text-primary">
              {last ?? "—"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Números sorteados ({drawn.size}/75)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-10 gap-1">
              {Array.from({ length: 75 }, (_, i) => i + 1).map((n) => (
                <span
                  key={n}
                  className={
                    drawn.has(n)
                      ? "flex aspect-square items-center justify-center rounded-md bg-primary text-[11px] font-bold text-primary-foreground"
                      : "flex aspect-square items-center justify-center rounded-md bg-muted text-[11px] text-muted-foreground"
                  }
                >
                  {n}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
