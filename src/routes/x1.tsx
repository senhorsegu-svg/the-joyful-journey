import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";

import { GameNav } from "@/components/game/GameNav";
import { Pitch2D } from "@/components/match/Pitch2D";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applyMatchWear, sectorStrength } from "@/lib/game/engine";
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
import type { Club, Posture } from "@/lib/game/types";
import { closeX1Match, openX1Match, sendX1Command, syncX1Match } from "@/lib/game/x1.functions";
import type { X1PublicState } from "@/lib/game/x1.types";
import { toSimView } from "@/utils/simView";

export const Route = createFileRoute("/x1")({
  head: () => ({
    meta: [
      { title: "Modo X1 Apostado — Football NFT" },
      {
        name: "description",
        content:
          "Matchmaking 1v1 com escrow de moedas e simulação validada no servidor: o vencedor leva o pote menos a taxa queimada.",
      },
      { property: "og:title", content: "Modo X1 Apostado — Football NFT" },
      {
        property: "og:description",
        content: "Trave sua aposta em escrow, encontre um oponente de força similar e dispute 90 minutos em tempo real.",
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

type Phase = "lobby" | "searching" | "live" | "result";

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
  const [session, setSession] = useState<{ matchId: string; sessionToken: string } | null>(null);
  const [match, setMatch] = useState<X1PublicState | null>(null);
  const [awayClub, setAwayClub] = useState<Club | null>(null);
  const [outcome, setOutcome] = useState<{ payout: number; fee: number; result: string } | null>(null);
  const settledRef = useRef(false);

  const openMatch = useServerFn(openX1Match);
  const sync = useServerFn(syncX1Match);
  const command = useServerFn(sendX1Command);
  const close = useServerFn(closeX1Match);

  const escrow = save ? getX1Escrow(save) : 0;
  const stats = save ? getX1Stats(save) : null;

  // Matchmaking + abertura da partida no servidor (o cliente não simula nada).
  useEffect(() => {
    if (phase !== "searching" || !save) return;
    let cancelled = false;
    const id = window.setTimeout(async () => {
      try {
        const opponent = matchmake(clubStrength(save.club));
        setAwayClub(opponent);
        const res = await openMatch({ data: { home: save.club, away: opponent, stake } });
        if (cancelled) return;
        setSession({ matchId: res.matchId, sessionToken: res.sessionToken });
        setMatch(res.state);
        setPhase("live");
      } catch {
        if (!cancelled) {
          setError("Não foi possível abrir a partida. Tente novamente.");
          setPhase("lobby");
        }
      }
    }, 700);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [phase, save, stake, openMatch]);

  // MATCH_SYNC: o relógio é do servidor; o polling só lê o estado autoritativo.
  useEffect(() => {
    if (phase !== "live" || !session) return;
    let active = true;
    const id = window.setInterval(async () => {
      try {
        const state = await sync({ data: session });
        if (active) setMatch(state);
      } catch {
        /* reconexão: próximo tick tenta de novo */
      }
    }, 300);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [phase, session, sync]);

  // Liquidação: valores vêm do servidor, aplicados uma única vez.
  useEffect(() => {
    if (phase !== "live" || !match?.finished || !session || settledRef.current) return;
    settledRef.current = true;
    void (async () => {
      const result = await close({ data: session });
      setSave((s) => ({ ...s, club: applyMatchWear(s.club) }));
      settleX1({ stake: match.stake, result: result.result, opponent: result.opponent, score: result.score });
      setOutcome({ payout: result.payout, fee: result.fee, result: result.result });
      setPhase("result");
    })();
  }, [phase, match, session, close, setSave]);

  if (!save) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando lobby…</p>
      </main>
    );
  }

  const pot = stake * 2;
  const fee = Math.round(pot * X1_FEE_RATE);
  const posture = match?.tactic.posture ?? save.club.tactic.posture;

  return (
    <main className="min-h-screen bg-background px-4 py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <GameNav />

        <header className="mb-6">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Player vs Player</p>
          <h1 className="text-3xl font-bold text-foreground md:text-4xl">Modo X1 apostado</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Simulação 100% validada no servidor. O vencedor leva o pote menos {Math.round(X1_FEE_RATE * 100)}% de taxa
            queimada; empate devolve as apostas.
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
                    : phase === "live"
                      ? "Partida ao vivo"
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
                        <Button key={s} variant={stake === s ? "default" : "outline"} onClick={() => setStake(s)}>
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
                      setMatch(null);
                      setSession(null);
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
                  <p className="text-sm text-muted-foreground">Buscando oponente com força de elenco similar…</p>
                </div>
              ) : null}

              {match && phase !== "lobby" && phase !== "searching" ? (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 text-right">
                      <p className="text-lg font-semibold text-foreground">{match.home.name}</p>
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
                      <p className="text-lg font-semibold text-foreground">{match.away.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {match.away.shots} finalizações · {match.away.possession}% posse
                      </p>
                    </div>
                  </div>
                  <Progress value={(match.minute / 90) * 100} />

                  <Pitch2D
                    sim={toSimView({
                      minute: match.minute,
                      finished: match.finished,
                      home: match.home,
                      away: match.away,
                      homeSquad: save.club.squad,
                      awaySquad: awayClub?.squad ?? save.club.squad,
                      events: match.events,
                    })}
                    homeColor={save.club.identity?.primary ?? "#2563eb"}
                    awayColor="#dc2626"
                  />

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
                  value={posture}
                  disabled={!session || phase !== "live"}
                  onValueChange={async (v) => {
                    if (!session) return;
                    const res = await command({
                      data: { ...session, command: { type: "SET_POSTURE", posture: v as Posture } },
                    });
                    if (res.accepted) setMatch(res.state);
                    else setError(`Comando recusado: ${res.reason}`);
                  }}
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
                  Comandos entram na fila do servidor e valem a partir do minuto seguinte. O oponente reage ao placar
                  após os 55 minutos.
                </p>
                {match ? (
                  <p className="text-xs text-muted-foreground">
                    Substituições usadas: {match.substitutionsUsed}/3 · sync #{match.seq}
                  </p>
                ) : null}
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
