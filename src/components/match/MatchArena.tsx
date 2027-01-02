import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LiveTacticsPanel } from "@/components/match/LiveTacticsPanel";
import { MatchLogFeed } from "@/components/match/MatchLogFeed";
import { Pitch2D } from "@/components/match/Pitch2D";
import { Scoreboard } from "@/components/match/Scoreboard";
import { TeamInstructions } from "@/components/tactics/TeamInstructions";
import { MATCH_MODES, modeBadgeLabel, type MatchMode } from "@/config/matchModes";
import type { ClubIdentity } from "@/lib/game/identity";
import {
  createMatchSim,
  pushSubEvent,
  simulateMinute,
  substitute,
  type MatchPosture,
  type MatchSim,
  type MatchTeam,
} from "@/utils/matchEngine";
import { lastChance } from "./lastChance";
import { CoachPanel } from "./CoachPanel";
import type { PlayerRoleId } from "@/utils/playerRoles";
import { teamOverall } from "@/utils/demoTeams";
import { saveInstructions, type TeamInstructions as Instructions } from "@/utils/teamInstructions";

const AWAY_COLOR = "#dc2626";

export interface MatchArenaProps {
  mode: MatchMode;
  stake?: number;
  home: MatchTeam;
  away: MatchTeam;
  instructions: Instructions;
  onInstructions: (next: Instructions) => void;
  homeIdentity?: ClubIdentity | null | undefined;
  /** Chamado uma única vez quando o apito final soa. */
  onFinish?: (sim: MatchSim) => void;
  onRestart?: () => void;
}

/**
 * Arena unificada: mesma jogabilidade, radar 2D e controles ao vivo em todos
 * os modos (treino livre, partida oficial e X1). O modo só muda o selo/economia.
 */
export function MatchArena({
  mode,
  stake = 0,
  home,
  away,
  instructions,
  onInstructions,
  homeIdentity,
  onFinish,
  onRestart,
}: MatchArenaProps) {
  const [sim, setSim] = useState<MatchSim>(() => createMatchSim({ ...home, instructions }, away));
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(500);
  const timer = useRef<number | null>(null);
  const settled = useRef(false);
  const info = MATCH_MODES[mode];
  const [revealed, setRevealed] = useState("");
  const chance = lastChance(sim);
  const pending = !!chance && chance.id !== revealed;
  const shownRef = useRef(sim);
  if (!pending) shownRef.current = sim;
  // placar e narração esperam a bola chegar
  const shown = shownRef.current;

  // ajustes táticos entram em vigor na simulação em andamento
  useEffect(() => {
    setSim((prev) => ({ ...prev, home: { ...prev.home, instructions } }));
  }, [instructions]);

  useEffect(() => {
    if (!running || sim.finished || pending) return;
    timer.current = window.setTimeout(() => {
      setSim((prev) => simulateMinute(aiAdjust(prev)));
    }, speed);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [running, sim, speed, pending]);

  // reserva: se a animação não avisar (aba oculta, por exemplo), libera o lance
  useEffect(() => {
    if (!pending || !chance) return;
    const id = window.setTimeout(() => setRevealed(chance.id), 10000);
    return () => window.clearTimeout(id);
  }, [pending, chance]);

  useEffect(() => {
    if (!sim.finished) return;
    setRunning(false);
    if (settled.current) return;
    settled.current = true;
    onFinish?.(sim);
  }, [sim, onFinish]);

  const skipToEnd = useCallback(() => {
    setRunning(false);
    setSim((prev) => {
      let s = prev;
      while (!s.finished) s = simulateMinute(aiAdjust(s));
      return s;
    });
  }, []);

  const skipToNextChance = useCallback(() => {
    setRunning(false);
    setSim((prev) => {
      const baseShots = prev.shots.home + prev.shots.away;
      let s = prev;
      let guard = 0;
      while (!s.finished && s.shots.home + s.shots.away === baseShots && guard < 90) {
        s = simulateMinute(aiAdjust(s));
        guard += 1;
      }
      return s;
    });
  }, []);

  const setRole = (playerId: string, roleId: PlayerRoleId) =>
    setSim((prev) => ({
      ...prev,
      home: {
        ...prev.home,
        starters: prev.home.starters.map((p) => (p.id === playerId ? { ...p, role: roleId } : p)),
      },
    }));

  const setPosture = (posture: MatchPosture) =>
    setSim((prev) => ({ ...prev, home: { ...prev.home, posture } }));

  const doSub = (outId: string, inId: string) =>
    setSim((prev) => {
      const outName = prev.home.starters.find((p) => p.id === outId)?.name ?? "titular";
      const inName = prev.home.bench.find((p) => p.id === inId)?.name ?? "reserva";
      const next = substitute(prev.home, outId, inId);
      if (next === prev.home) return prev;
      return pushSubEvent({ ...prev, home: next }, "home", outName, inName);
    });

  const homeColor = homeIdentity?.primary ?? "#2563eb";
  const badge = useMemo(() => modeBadgeLabel(mode, stake), [mode, stake]);

  return (
    <div className="grid gap-4 lg:h-[calc(100dvh-1.5rem)] lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 lg:overflow-y-auto">
        <Scoreboard
          sim={shown}
          running={running}
          speed={speed}
          onToggle={() => setRunning((r) => !r)}
          onSpeed={setSpeed}
          onSkip={skipToEnd}
          onSkipChance={skipToNextChance}
          homeIdentity={homeIdentity}
          homeColor={homeColor}
          awayColor={AWAY_COLOR}
        >
          <Pitch2D
            sim={sim}
            homeColor={homeColor}
            awayColor={AWAY_COLOR}
            pace={speed >= 1000 ? 1 : speed >= 500 ? 1.5 : 2.5}
            onResolve={setRevealed}
          />
        </Scoreboard>
      </div>

      <div className="min-h-0 space-y-3 lg:overflow-y-auto lg:pr-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={mode === "simulation" ? "secondary" : "default"}
            className="tracking-wide"
          >
            {badge}
          </Badge>
          <span className="text-xs text-muted-foreground">{info.description}</span>
        </div>

        <CoachPanel
          sim={shown}
          onSub={doSub}
          free={mode === "simulation"}
          onFormation={(formation) =>
            setSim((prev) => ({ ...prev, home: { ...prev.home, formation } }))
          }
        />
        <MatchLogFeed sim={shown} />
        <TeamInstructions
          instructions={instructions}
          starters={sim.home.starters}
          onChange={onInstructions}
          onSave={saveInstructions}
        />
        <LiveTacticsPanel
          team={sim.home}
          onPosture={setPosture}
          onSub={doSub}
          onRole={setRole}
          disabled={sim.finished}
        />
        <Card>
          <CardContent className="space-y-2 pt-6 text-xs text-muted-foreground">
            <p>
              Adversário: <span className="text-foreground">{sim.away.posture}</span> · overall{" "}
              {teamOverall(sim.away)}
            </p>
            <p>Ele reage ao placar a partir dos 35 minutos. Leia o jogo e responda.</p>
            {onRestart && (
              <Button variant="outline" size="sm" onClick={onRestart}>
                Sair da partida
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/** IA simples do visitante: muda de postura conforme o placar após os 60'. */
function aiAdjust(sim: MatchSim): MatchSim {
  if (sim.minute < 35) return sim;
  const diff = sim.score.away - sim.score.home;
  const posture: MatchPosture = diff < 0 ? "ofensiva" : diff > 0 ? "retranca" : sim.away.posture;
  if (posture === sim.away.posture) return sim;
  return { ...sim, away: { ...sim.away, posture } };
}
