import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { GameNav } from "@/components/game/GameNav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applyMatchWear, createMatch, sectorStrength, tickMinute, type LiveMatchState } from "@/lib/game/engine";
import { generateOpponent } from "@/lib/game/generator";
import {
  X1_FEE_RATE,
  X1_STAKES,
  getX1Escrow,
  getX1Stats,
  lockX1Stake,
  settleX1,
  useGame,
} from "@/lib/game/store";
import type { Club, MatchState, Posture } from "@/lib/game/types";

export const Route = createFileRoute("/x1")({
  head: () => ({
    meta: [
      { title: "Modo X1 Apostado — Football NFT" },
      {
        name: "description",
        content:
          "Matchmaking 1v1 com escrow de moedas: o vencedor leva o pote menos a taxa da plataforma queimada.",
      },
      { property: "og:title", content: "Modo X1 Apostado — Football NFT" },
      {
        property: "og:description",
        content: "Trave sua aposta em escrow, encontre um oponente de força similar e dispute 90 minutos.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: X1Page,
});

const POSTURES: { value: Posture; label: string }[] = [
  { value: "retranca", label: "Retranca" },
  { value: "contra-ataque", label: "Contra-ataque" },
  { value: "equilibrio", label: "Equilíbrio" },
  { value: "ofensivo", label: "Ofensivo" },
  { value: "pressao-alta", label: "Pressão alta" },
];

type Phase = "lobby" | "searching" | "ready" | "live" | "result";

/** Força média do elenco, usada apenas para pareamento. */
function clubStrength(club: Club): number {
  const s = sectorStrength(club.squad);
  return (s.attack + s.midfield + s.defense + s.keeper) / 4;
}

/** Escolhe entre candidatos o oponente com força mais próxima (matchmaking). */
function matchmake(target: number): Club {
  const candidates = [generateOpponent(), generateOpponent(), generateOpponent()];
  return candidates.reduce((best, c) =>
    Math.abs(clubStrength(c) - target) < Math.abs(clubStrength(best) - target) ? c : best,
  );
}

function X1Page() {
  const [save, setSave] = useGame();
  const [phase, setPhase] = useState<Phase>("lobby");
  const [stake, setStake] = useState<number>(X1_STAKES[0]);
  const [error, setError] = useState<string | null>(null);
  const [home, setHome] = useState<Club | null>(null);
  const [away, setAway] = useState<Club | null>(null);
  const [match, setMatch] = useState<LiveMatchState | null>(null);
  const [outcome, setOutcome] = useState<{ payout: number; fee: number; result: string } | null>(null);
  const settledRef = useRef(false);

  const homeSectors = useMemo(() => (home ? sectorStrength(home.squad) : null), [home]);
  const awaySectors = useMemo(() => (away ? sectorStrength(away.squad) : null), [away]);

  const escrow = save ? getX1Escrow(save) : 0;
  const stats = save ? getX1Stats(save) : null;

  // Matchmaking simulado com pequena espera na fila.
  useEffect(() => {
    if (phase !== "searching" || !save) return;
    const id = window.setTimeout(() => {
      const opponent = matchmake(clubStrength(save.club));
      setHome(save.club);
      setAway(opponent);
      setMatch(createMatch(save.club, opponent));
      setPhase("ready");
    }, 900);
    return () => window.clearTimeout(id);
  }, [phase, save]);

  const aiAdjust = useCallback((opponent: Club, state: LiveMatchState): Club => {
    if (state.minute < 55) return opponent;
    const diff = state.away.score - state.home.score;
    const posture: Posture = diff < 0 ? "ofensivo" : diff > 0 ? "retranca" : opponent.tactic.posture;
    if (posture === opponent.tactic.posture) return opponent;
    return { ...opponent, tactic: { ...opponent.tactic, posture } };
  }, []);

  useEffect(() => {
    if (phase !== "live" || !match || !home || !away || !homeSectors || !awaySectors) return;
    if (match.finished) return;
    const id = window.setTimeout(() => {
      const adjusted = aiAdjust(away, match);
      if (adjusted !== away) setAway(adjusted);
      setMatch((prev) =>
        prev
          ? tickMinute(prev, { club: home, sectors: homeSectors }, { club: adjusted, sectors: awaySectors })
          : prev,
      );
    }, 220);
    return () => window.clearTimeout(id);
  }, [phase, match, home, away, homeSectors, awaySectors, aiAdjust]);

  // Liquidação do escrow uma única vez ao fim dos 90 minutos.
  useEffect(() => {
    if (phase !== "live" || !match?.finished || settledRef.current || !home || !away) return;
    settledRef.current = true;
    const result =
      match.home.score > match.away.score ? "win" : match.home.score < match.away.score ? "loss" : "draw";
    setSave((s) => ({ ...s, club: applyMatchWear({ ...s.club, tactic: home.tactic }) }));
    const settlement = settleX1({
      stake,
      result,
      opponent: away.name,
      score: `${match.home.score}-${match.away.score}`,
    });
    setOutcome(settlement);
    setPhase("result");
  }, [phase, match, home, away, stake, setSave]);

  if (!save) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando lobby…</p>
      </main>
    );
  }

  const pot = stake * 2;
  const fee = Math.round(pot * X1_FEE_RATE);

  return (
    <main className="min-h-screen bg-background px-4 py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <GameNav />

        <header className="mb-6">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Player vs Player</p>
          <h1 className="text-3xl font-bold text-foreground md:text-4xl">Modo X1 apostado</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Os dois lados travam moedas em escrow. O vencedor leva o pote menos {Math.round(X1_FEE_RATE * 100)}% de
            taxa queimada; empate devolve as apostas.
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-[1fr_320px]">
          <Card>
            <CardHeader>
              <CardTitle>
                {phase === "lobby"
                  ? "Lobby"
                  : phase === "searching"
                    ? "Procurando oponente…"
                    : phase === "ready"
                      ? "Escrow travado"
                      : phase === "live"
                        ? "Partida disputada"
                        : "Resultado"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {phase === "lobby" ? (
                <>
                  <div className="space-y-2">
                    <Label>Valor da aposta</Label>
                    <div className="flex gap-2">
                      {X1_STAKES.map((s) => (
                        <Button
                          key={s}
                          variant={stake === s ? "default" : "outline"}
                          onClick={() => setStake(s)}
                        >
                          {s.toLocaleString("pt-BR")}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border p-3 text-sm text-muted-foreground">
                    <p>
                      Pote: <span className="font-semibold text-foreground">{pot.toLocaleString("pt-BR")}</span> moedas
                    </p>
                    <p>
                      Taxa queimada: <span className="text-foreground">{fee.toLocaleString("pt-BR")}</span> · prêmio
                      líquido{" "}
                      <span className="font-semibold text-foreground">{(pot - fee).toLocaleString("pt-BR")}</span>
                    </p>
                  </div>
                  {error ? <p className="text-sm text-destructive">{error}</p> : null}
                  <Button
                    className="w-full"
                    disabled={save.club.coins < stake}
                    onClick={() => {
                      const res = lockX1Stake(stake);
                      if ("error" in res) {
                        setError(res.error);
                        return;
                      }
                      setError(null);
                      setOutcome(null);
                      settledRef.current = false;
                      setPhase("searching");
                    }}
                  >
                    Travar {stake.toLocaleString("pt-BR")} e buscar partida
                  </Button>
                </>
              ) : null}

              {phase === "searching" ? (
                <div className="space-y-3">
                  <Progress value={60} />
                  <p className="text-sm text-muted-foreground">
                    Buscando oponente com força de elenco similar…
                  </p>
                </div>
              ) : null}

              {match && home && away && phase !== "lobby" && phase !== "searching" ? (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 text-right">
                      <p className="text-lg font-semibold text-foreground">{home.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {match.home.shots} finalizações · {match.home.possession}% posse
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-4xl font-bold tabular-nums text-foreground">
                        {match.home.score} - {match.away.score}
                      </p>
                      <Badge variant="outline">{match.minute}'</Badge>
                    </div>
                    <div className="flex-1">
                      <p className="text-lg font-semibold text-foreground">{away.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {match.away.shots} finalizações · {match.away.possession}% posse
                      </p>
                    </div>
                  </div>
                  <Progress value={(match.minute / 90) * 100} />

                  {phase === "ready" ? (
                    <Button className="w-full" onClick={() => setPhase("live")}>
                      Apitar início ({escrow.toLocaleString("pt-BR")} em escrow)
                    </Button>
                  ) : null}

                  {phase === "result" && outcome ? (
                    <div className="space-y-3">
                      <div className="rounded-lg border border-border p-3 text-sm">
                        <p className="font-semibold text-foreground">
                          {outcome.result === "win"
                            ? "Vitória — pote liberado"
                            : outcome.result === "draw"
                              ? "Empate — aposta devolvida"
                              : "Derrota — escrow perdido"}
                        </p>
                        <p className="text-muted-foreground">
                          Recebido: {outcome.payout.toLocaleString("pt-BR")} moedas
                          {outcome.fee > 0 ? ` · taxa queimada ${outcome.fee.toLocaleString("pt-BR")}` : ""}
                        </p>
                      </div>
                      <Button className="w-full" onClick={() => setPhase("lobby")}>
                        Voltar ao lobby
                      </Button>
                    </div>
                  ) : null}

                  <div className="max-h-72 space-y-2 overflow-y-auto pr-2">
                    {[...match.events].reverse().map((e, i) => (
                      <div
                        key={`${e.minute}-${i}`}
                        className={`rounded-md border-l-2 px-3 py-2 text-sm ${
                          e.type === "gol"
                            ? "border-primary bg-primary/10 font-semibold text-foreground"
                            : "border-border text-muted-foreground"
                        }`}
                      >
                        <span className="mr-2 tabular-nums text-xs">{e.minute}'</span>
                        {e.text}
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Banco de reservas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Label>Postura</Label>
                <Select
                  value={home?.tactic.posture ?? save.club.tactic.posture}
                  disabled={!home || phase === "result"}
                  onValueChange={(v) =>
                    setHome((c) => (c ? { ...c, tactic: { ...c.tactic, posture: v as Posture } } : c))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {POSTURES.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  O oponente reage ao placar a partir dos 55 minutos.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Escrow e histórico</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Em escrow agora:{" "}
                  <span className="font-semibold text-foreground">{escrow.toLocaleString("pt-BR")}</span> moedas
                </p>
                {stats ? (
                  <>
                    <p>
                      Disputas: <span className="text-foreground">{stats.played}</span> · {stats.won}V {stats.drawn}E{" "}
                      {stats.lost}D
                    </p>
                    <p>
                      Saldo líquido:{" "}
                      <span className="font-semibold text-foreground">{stats.net.toLocaleString("pt-BR")}</span> moedas
                    </p>
                  </>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
