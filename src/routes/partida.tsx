import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ClubBadge } from "@/components/club/ClubBadge";
import { Pitch2D } from "@/components/match/Pitch2D";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { applyMatchWear, createMatch, sectorStrength, tickMinute, type LiveMatchState } from "@/lib/game/engine";
import { generateOpponent } from "@/lib/game/generator";
import { getIdentity } from "@/lib/game/identity";
import { useGame } from "@/lib/game/store";
import { toSimView } from "@/utils/simView";
import type { Club, Posture } from "@/lib/game/types";

export const Route = createFileRoute("/partida")({
  head: () => ({
    meta: [
      { title: "Partida ao vivo — Football NFT" },
      {
        name: "description",
        content:
          "Simulação minuto a minuto: altere postura, formação e intensidade durante os 90 minutos.",
      },
      { property: "og:title", content: "Partida ao vivo — Football NFT" },
      {
        property: "og:description",
        content: "Acompanhe a narração minuto a minuto e ajuste a tática em tempo real.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MatchPage,
});

const POSTURES: { value: Posture; label: string }[] = [
  { value: "retranca", label: "Retranca" },
  { value: "contra-ataque", label: "Contra-ataque" },
  { value: "equilibrio", label: "Equilíbrio" },
  { value: "ofensivo", label: "Ofensivo" },
  { value: "pressao-alta", label: "Pressão alta" },
];

const SPEEDS = [
  { label: "1×", ms: 1000 },
  { label: "2×", ms: 500 },
  { label: "5×", ms: 200 },
];

function MatchPage() {
  const [save, setSave] = useGame();
  const [match, setMatch] = useState<LiveMatchState | null>(null);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(500);
  const [homeClub, setHomeClub] = useState<Club | null>(null);
  const [awayClub, setAwayClub] = useState<Club | null>(null);
  const settledRef = useRef(false);
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!save || homeClub) return;
    setHomeClub(save.club);
    setAwayClub(save.opponent);
    setMatch(createMatch(save.club, save.opponent));
  }, [save, homeClub]);

  const homeSectors = useMemo(() => (homeClub ? sectorStrength(homeClub.squad) : null), [homeClub]);
  const awaySectors = useMemo(() => (awayClub ? sectorStrength(awayClub.squad) : null), [awayClub]);

  const aiAdjust = useCallback((away: Club, state: LiveMatchState): Club => {
    const diff = state.away.score - state.home.score;
    if (state.minute < 55) return away;
    const posture: Posture = diff < 0 ? "ofensivo" : diff > 0 ? "retranca" : away.tactic.posture;
    if (posture === away.tactic.posture) return away;
    return { ...away, tactic: { ...away.tactic, posture } };
  }, []);

  useEffect(() => {
    if (!running || !match || !homeClub || !awayClub || !homeSectors || !awaySectors) return;
    if (match.finished) return;
    const id = window.setTimeout(() => {
      const adjustedAway = aiAdjust(awayClub, match);
      if (adjustedAway !== awayClub) setAwayClub(adjustedAway);
      setMatch((prev) =>
        prev
          ? tickMinute(prev, { club: homeClub, sectors: homeSectors }, { club: adjustedAway, sectors: awaySectors })
          : prev,
      );
    }, speed);
    return () => window.clearTimeout(id);
  }, [running, match, homeClub, awayClub, homeSectors, awaySectors, speed, aiAdjust]);

  // Resultado: aplica prêmio, desgaste e novo adversário uma única vez.
  useEffect(() => {
    if (!match?.finished || settledRef.current || !homeClub) return;
    settledRef.current = true;
    setRunning(false);
    const won = match.home.score > match.away.score;
    const drew = match.home.score === match.away.score;
    const prize = won ? 6000 : drew ? 2500 : 900;
    setSave((s) => {
      const worn = applyMatchWear({ ...s.club, tactic: homeClub.tactic });
      return {
        ...s,
        club: { ...worn, coins: s.club.coins + prize },
        opponent: generateOpponent(),
        record: {
          wins: s.record.wins + (won ? 1 : 0),
          draws: s.record.draws + (drew ? 1 : 0),
          losses: s.record.losses + (!won && !drew ? 1 : 0),
        },
        log: [
          `${match.home.score}-${match.away.score} vs ${match.away.name} · +${prize} moedas`,
          ...s.log,
        ].slice(0, 30),
      };
    });
  }, [match, homeClub, setSave]);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: 0 });
  }, [match?.events.length]);

  if (!save || !match || !homeClub || !awayClub) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Preparando gramado…</p>
      </main>
    );
  }

  const updateTactic = (patch: Partial<Club["tactic"]>) =>
    setHomeClub((c) => (c ? { ...c, tactic: { ...c.tactic, ...patch } } : c));

  const events = [...match.events].reverse();

  const simView = toSimView({
    minute: match.minute,
    finished: match.finished,
    home: match.home,
    away: match.away,
    homeSquad: match.sides.home.squad,
    awaySquad: match.sides.away.squad,
    events: match.events,
  });

  return (
    <main className="min-h-screen bg-background px-4 py-8 md:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <Button asChild variant="ghost">
            <Link to="/">← Central do clube</Link>
          </Button>
          <div className="flex gap-2">
            {SPEEDS.map((s) => (
              <Button
                key={s.ms}
                size="sm"
                variant={speed === s.ms ? "default" : "outline"}
                onClick={() => setSpeed(s.ms)}
              >
                {s.label}
              </Button>
            ))}
          </div>
        </div>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-1 items-center justify-end gap-3 text-right">
                <div>
                <p className="text-lg font-semibold text-foreground">{getIdentity(homeClub).name}</p>
                <p className="text-xs text-muted-foreground">
                  {match.home.shots} finalizações · {match.home.possession}% posse
                </p>
                </div>
                <ClubBadge identity={getIdentity(homeClub)} size={40} className="rounded-md" />
              </div>
              <div className="text-center">
                <p className="text-4xl font-bold tabular-nums text-foreground">
                  {match.home.score} - {match.away.score}
                </p>
                <Badge variant="outline">{match.minute}'</Badge>
              </div>
              <div className="flex-1">
                <p className="text-lg font-semibold text-foreground">{awayClub.name}</p>
                <p className="text-xs text-muted-foreground">
                  {match.away.shots} finalizações · {match.away.possession}% posse
                </p>
              </div>
            </div>
            <Progress className="mt-4" value={(match.minute / 90) * 100} />
            <div className="mt-4 flex justify-center gap-2">
              {match.finished ? (
                <Button
                  onClick={() => {
                    settledRef.current = false;
                    const fresh = getFresh(save.club, save.opponent);
                    setHomeClub(fresh.home);
                    setAwayClub(fresh.away);
                    setMatch(createMatch(fresh.home, fresh.away));
                  }}
                >
                  Nova partida
                </Button>
              ) : (
                <Button onClick={() => setRunning((r) => !r)}>
                  {running ? "Pausar" : match.minute === 0 ? "Iniciar partida" : "Continuar"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Pitch2D
          sim={simView}
          homeColor={getIdentity(homeClub).primary}
          awayColor="#dc2626"
        />

        <div className="grid gap-6 md:grid-cols-[1fr_320px]">
          <Card>

            <CardHeader>
              <CardTitle>Narração</CardTitle>
            </CardHeader>
            <CardContent>
              <div ref={feedRef} className="max-h-96 space-y-2 overflow-y-auto pr-2">
                {events.map((e, i) => (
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
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Banco de reservas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Postura</Label>
                <Select
                  value={homeClub.tactic.posture}
                  onValueChange={(v) => updateTactic({ posture: v as Posture })}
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
              </div>
              <div className="space-y-2">
                <Label>Intensidade: {homeClub.tactic.intensity}</Label>
                <Slider
                  min={1}
                  max={10}
                  step={1}
                  value={[homeClub.tactic.intensity]}
                  onValueChange={([v]) => updateTactic({ intensity: v ?? 6 })}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Adversário: <span className="text-foreground">{awayClub.tactic.posture}</span>. Ele reage ao placar
                a partir dos 55 minutos — antecipe a mudança.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}

function getFresh(club: Club, opponent: Club) {
  return { home: club, away: opponent };
}
