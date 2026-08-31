import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { GameNav } from "@/components/game/GameNav";
import { TeamInstructions } from "@/components/tactics/TeamInstructions";
import { LiveTacticsPanel } from "@/components/match/LiveTacticsPanel";
import { MatchLogFeed } from "@/components/match/MatchLogFeed";
import { Pitch2D } from "@/components/match/Pitch2D";
import { Scoreboard } from "@/components/match/Scoreboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getIdentity } from "@/lib/game/identity";
import { useGame } from "@/lib/game/store";
import { buildClubTeam, loadClubTactics, type ClubTacticState } from "@/utils/clubTactics";
import { createDemoTeams, teamOverall } from "@/utils/demoTeams";
import {
  createMatchSim,
  pushSubEvent,
  simulateMinute,
  substitute,
  type MatchPosture,
  type MatchSim,
} from "@/utils/matchEngine";
import type { PlayerRoleId } from "@/utils/playerRoles";
import {
  DEFAULT_INSTRUCTIONS,
  loadInstructions,
  saveInstructions,
  type TeamInstructions as Instructions,
} from "@/utils/teamInstructions";

export const Route = createFileRoute("/match")({
  head: () => ({
    meta: [
      { title: "Simulação ao vivo — painel tático" },
      {
        name: "description",
        content:
          "Simulação minuto a minuto com radar 2D, narração colorida, fôlego em tempo real e trocas de postura durante a partida.",
      },
      { property: "og:title", content: "Simulação ao vivo — painel tático" },
      {
        property: "og:description",
        content: "Motor de partida 1-90', duelos ponderados, stamina e substituições rápidas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MatchDashboard,
});

function MatchDashboard() {
  const [save] = useGame();
  const identity = save ? getIdentity(save.club) : null;
  const [sim, setSim] = useState<MatchSim | null>(null);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(500);
  const timer = useRef<number | null>(null);
  const [instructions, setInstructions] = useState<Instructions>(DEFAULT_INSTRUCTIONS);
  const [club, setClub] = useState<ClubTacticState | null>(null);
  const previewSquad = useMemo(
    () => club?.setup.starters.map((id) => club.squad.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p) ?? [],
    [club],
  );

  // tática do clube + instruções persistidas (lidas após a hidratação)
  useEffect(() => {
    const state = loadClubTactics();
    setClub(state);
    setInstructions(state.instructions ?? loadInstructions());
  }, []);

  const startDemo = useCallback(() => {
    const { away } = createDemoTeams();
    const home = club
      ? buildClubTeam(club, {
          id: "club",
          name: identity?.name ?? "Meu Clube",
          badge: identity?.name?.slice(0, 2).toUpperCase() ?? "MC",
          posture: "ofensiva",
        })
      : createDemoTeams().home;
    setSim(createMatchSim({ ...home, instructions }, away));
    setRunning(false);
  }, [club, identity, instructions]);

  // qualquer ajuste tático entra em vigor na simulação em andamento
  useEffect(() => {
    setSim((prev) => (prev ? { ...prev, home: { ...prev.home, instructions } } : prev));
  }, [instructions]);

  // clock controlado: um timeout por minuto, sem travar a UI.
  // Minutos de perigo ganham tempo extra para a jogada 2D se desenrolar.
  useEffect(() => {
    if (!running || !sim || sim.finished) return;
    const last = sim.events[sim.events.length - 1];
    const dangerous =
      !!last && last.minute === sim.minute && (last.kind === "gol" || last.kind === "defesa" || last.kind === "falta");
    const delay = dangerous ? Math.max(speed, last.kind === "gol" ? 3600 : 2600) : speed;
    timer.current = window.setTimeout(() => {
      setSim((prev) => (prev ? simulateMinute(aiAdjust(prev)) : prev));
    }, delay);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [running, sim, speed]);


  useEffect(() => {
    if (sim?.finished) setRunning(false);
  }, [sim?.finished]);

  const skipToEnd = () => {
    setRunning(false);
    setSim((prev) => {
      if (!prev) return prev;
      let s = prev;
      while (!s.finished) s = simulateMinute(aiAdjust(s));
      return s;
    });
  };

  /** Avança minutos até surgir uma nova finalização (ou o fim do jogo). */
  const skipToNextChance = () => {
    setRunning(false);
    setSim((prev) => {
      if (!prev) return prev;
      const baseShots = prev.shots.home + prev.shots.away;
      let s = prev;
      let guard = 0;
      while (!s.finished && s.shots.home + s.shots.away === baseShots && guard < 90) {
        s = simulateMinute(aiAdjust(s));
        guard += 1;
      }
      return s;
    });
  };

  const setRole = (playerId: string, roleId: PlayerRoleId) =>
    setSim((prev) =>
      prev
        ? {
            ...prev,
            home: {
              ...prev.home,
              starters: prev.home.starters.map((p) => (p.id === playerId ? { ...p, role: roleId } : p)),
            },
          }
        : prev,
    );

  const setPosture = (posture: MatchPosture) =>
    setSim((prev) => (prev ? { ...prev, home: { ...prev.home, posture } } : prev));

  const doSub = (outId: string, inId: string) =>
    setSim((prev) => {
      if (!prev) return prev;
      const outName = prev.home.starters.find((p) => p.id === outId)?.name ?? "titular";
      const inName = prev.home.bench.find((p) => p.id === inId)?.name ?? "reserva";
      const home = substitute(prev.home, outId, inId);
      if (home === prev.home) return prev;
      return pushSubEvent({ ...prev, home }, "home", outName, inName);
    });

  return (
    <main className="min-h-screen bg-background">
      <GameNav />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-8">
        <header className="space-y-1">
          <h1 className="text-2xl font-bold text-foreground">Simulação de partida ao vivo</h1>
          <p className="text-sm text-muted-foreground">
            Duelos ponderados por atributos, bônus tático, RNG controlado e fôlego caindo minuto a minuto.
          </p>
        </header>

        {!sim ? (
          <Card>
            <CardHeader>
              <CardTitle>Partida demonstrativa</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <DemoCard
                  title={identity?.name ?? "Rio Verde FC"}
                  desc="Seu clube · Favorito · Overall 82 · Ofensiva"
                />
                <DemoCard title="Serra Azul EC" desc="Zebra · Overall 63 · Contra-Ataque" />
              </div>
              <Button onClick={startDemo}>Iniciar partida demo</Button>
            </CardContent>
          </Card>
        ) : null}

        {!sim ? (
          <div className="max-w-2xl">
            <TeamInstructions
              instructions={instructions}
              starters={previewSquad}
              onChange={setInstructions}
              onSave={saveInstructions}
            />
          </div>
        ) : (
          <>
            <Scoreboard
              sim={sim}
              running={running}
              speed={speed}
              onToggle={() => setRunning((r) => !r)}
              onSpeed={setSpeed}
              onSkip={skipToEnd}
              onSkipChance={skipToNextChance}
              homeIdentity={identity}
            />
            <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
              <div className="space-y-6">
                <Pitch2D
                  sim={sim}
                  homeColor={identity?.primary ?? "#2563eb"}
                  awayColor="#dc2626"
                />
                <MatchLogFeed sim={sim} />
              </div>
              <div className="space-y-6">
                <TeamInstructions
                  instructions={instructions}
                  starters={sim.home.starters}
                  onChange={setInstructions}
                  onSave={saveInstructions}
                />
                <LiveTacticsPanel team={sim.home} onPosture={setPosture} onSub={doSub} onRole={setRole} disabled={sim.finished} />
                <Card>
                  <CardContent className="space-y-2 pt-6 text-xs text-muted-foreground">
                    <p>
                      Adversário: <span className="text-foreground">{sim.away.posture}</span> · overall{" "}
                      {teamOverall(sim.away)}
                    </p>
                    <p>Ele reage ao placar a partir dos 60 minutos — antecipe a mudança de postura.</p>
                    <Button variant="outline" size="sm" onClick={startDemo}>
                      Reiniciar demo
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function DemoCard({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-lg border border-border p-4">
      <p className="font-semibold text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">{desc}</p>
    </div>
  );
}

/** IA simples do visitante: muda de postura conforme o placar após os 60'. */
function aiAdjust(sim: MatchSim): MatchSim {
  if (sim.minute < 60) return sim;
  const diff = sim.score.away - sim.score.home;
  const posture: MatchPosture = diff < 0 ? "ofensiva" : diff > 0 ? "retranca" : sim.away.posture;
  if (posture === sim.away.posture) return sim;
  return { ...sim, away: { ...sim.away, posture } };
}
