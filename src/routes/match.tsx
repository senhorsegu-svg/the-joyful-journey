import { withTraitBonus } from "@/utils/traits";
import { chemistry } from "@/utils/chemistry";
import { MatchLoading } from "@/components/art/MatchLoading";
import type { MatchPlayer } from "@/utils/matchEngine";
import { loadPosture, POSTURES } from "@/utils/coach";
import { FORMATIONS_LIST } from "@/utils/formations";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import { GameNav } from "@/components/game/GameNav";
import { MatchArena } from "@/components/match/MatchArena";
import { MatchEntryModal } from "@/components/match/MatchEntryModal";
import { TeamInstructions } from "@/components/tactics/TeamInstructions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BURN_RATE,
  MATCH_MODES,
  OFFICIAL_ENTRY_FEE,
  OFFICIAL_REWARD,
  OFFICIAL_XP,
  X1_MATCH_STAKES,
  isMatchMode,
  type MatchMode,
} from "@/config/matchModes";
import { getIdentity } from "@/lib/game/identity";
import { settleOfficialMatch, settleX1, spendCoins, useGame } from "@/lib/game/store";
import { buildClubTeam, loadClubTactics, type ClubTacticState } from "@/utils/clubTactics";
import { createDemoTeams } from "@/utils/demoTeams";
import type { MatchSim, MatchTeam } from "@/utils/matchEngine";
import { consumeContractGames } from "@/utils/playerProfile";
import {
  DEFAULT_INSTRUCTIONS,
  loadInstructions,
  saveInstructions,
  type TeamInstructions as Instructions,
} from "@/utils/teamInstructions";

interface Search {
  mode: MatchMode;
}

export const Route = createFileRoute("/match")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    mode: isMatchMode(search["mode"]) ? search["mode"] : "simulation",
  }),
  head: () => ({
    meta: [
      { title: "Arena de partidas — treino, oficial e X1" },
      {
        name: "description",
        content:
          "Uma única arena para treino livre, partida oficial com moedas e X1 apostado: radar 2D, controles táticos ao vivo e narração minuto a minuto.",
      },
      { property: "og:title", content: "Arena de partidas — treino, oficial e X1" },
      {
        property: "og:description",
        content: "Mesma jogabilidade nos três modos; só mudam a taxa de entrada e a premiação.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MatchDashboard,
});

function MatchDashboard() {
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const [save] = useGame();
  const identity = save ? getIdentity(save.club) : null;
  const balance = save?.club.coins ?? 0;
  const players = save?.club.squad;

  const [instructions, setInstructions] = useState<Instructions>(DEFAULT_INSTRUCTIONS);
  const [club, setClub] = useState<ClubTacticState | null>(null);
  const [stake, setStake] = useState<number>(X1_MATCH_STAKES[0]);
  const [modalOpen, setModalOpen] = useState(false);
  const [live, setLive] = useState<{ home: MatchTeam; away: MatchTeam; stake: number } | null>(
    null,
  );

  useEffect(() => {
    if (!players) return;
    const state = loadClubTactics(players);
    setClub(state);
    setInstructions(state.instructions ?? loadInstructions());
  }, [players]);

  const previewSquad = useMemo(
    () =>
      club?.setup.starters
        .map((id) => club.squad.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => !!p) ?? [],
    [club],
  );

  const cost = mode === "official" ? OFFICIAL_ENTRY_FEE : mode === "x1" ? stake : 0;

  const buildTeams = useCallback(() => {
    const { away, home: fallback } = createDemoTeams();
    const home = club
      ? buildClubTeam(club, {
          id: "club",
          name: identity?.name ?? "Meu Clube",
          badge: identity?.name?.slice(0, 2).toUpperCase() ?? "MC",
          posture: loadPosture(),
        })
      : fallback;
    // cada adversário chega com um plano e um nível diferentes
    const pickOne = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;
    // o adversário fica próximo do nível do seu time: de um pouco mais fraco a bem mais forte
    const level = (list: MatchPlayer[]) =>
      list.reduce((n, p) => n + p.finishing + p.passing + p.defending, 0) / (list.length * 3);
    const boost =
      Math.round(level(home.starters) - level(away.starters)) +
      4 /* o rival conta com um time entrosado: química baixa vira desvantagem */ +
      Math.floor(Math.random() * 13) -
      5;
    const rival: MatchTeam = {
      ...away,
      posture: pickOne(POSTURES),
      formation: pickOne(FORMATIONS_LIST),
      starters: away.starters.map((p) => ({
        ...p,
        finishing: Math.max(20, Math.min(99, p.finishing + boost)),
        passing: Math.max(20, Math.min(99, p.passing + boost)),
        defending: Math.max(20, Math.min(99, p.defending + boost)),
      })),
    };
    const { bonus } = chemistry(home.starters, home.formation);
    const up = (v: number) => Math.min(99, v + bonus);
    const united: MatchTeam = {
      ...home,
      bench: home.bench.map(withTraitBonus),
      starters: home.starters.map(withTraitBonus).map((p) => ({
        ...p,
        finishing: up(p.finishing),
        passing: up(p.passing),
        defending: up(p.defending),
      })),
    };
    return { home: united, away: rival };
  }, [club, identity]);

  const launch = useCallback(
    (paidStake: number) => {
      const { home, away } = buildTeams();
      if (MATCH_MODES[mode].consumesContract) {
        consumeContractGames(
          [...home.starters, ...home.bench].map((p) => p.id),
          [...home.starters, ...home.bench],
        );
      }
      setLive({ home, away, stake: paidStake });
      setModalOpen(false);
    },
    [buildTeams, mode],
  );

  const [loading, setLoading] = useState(false);
  const endLoading = useCallback(() => setLoading(false), []);

  const start = () => {
    if (mode === "simulation") {
      setLoading(true);
      launch(0);
      return;
    }
    setModalOpen(true);
  };

  const confirmEntry = () => {
    const label = mode === "x1" ? `Aposta X1 de ${cost} moedas` : "Inscrição em partida oficial";
    const res = spendCoins(cost, mode === "x1" ? "X1_STAKE" : "OFFICIAL_ENTRY", label);
    if ("error" in res) return;
    setLoading(true);
    launch(cost);
  };

  const handleFinish = useCallback(
    (sim: MatchSim) => {
      const result: "win" | "loss" | "draw" =
        sim.score.home > sim.score.away ? "win" : sim.score.home < sim.score.away ? "loss" : "draw";
      const score = `${sim.score.home}-${sim.score.away}`;
      if (mode === "official") {
        settleOfficialMatch({
          result,
          reward: OFFICIAL_REWARD[result],
          xp: OFFICIAL_XP[result],
          opponent: sim.away.name,
          score,
        });
      }
      if (mode === "x1" && live) {
        settleX1({ stake: live.stake, result, opponent: sim.away.name, score, feeRate: BURN_RATE });
      }
    },
    [mode, live],
  );

  return (
    <main className="stadium-bg min-h-screen bg-background">
      <div
        className={`mx-auto space-y-4 px-4 ${live ? "max-w-[1700px] py-3 lg:[&>header]:hidden" : "max-w-6xl py-4 md:px-8"}`}
      >
        <GameNav />
        {loading ? <MatchLoading onDone={endLoading} /> : null}
        {!live ? (
          <header className="flex flex-wrap items-center gap-4 rounded-xl border border-primary/30 bg-card/85 p-4 backdrop-blur">
            <span className="grid h-14 w-14 place-items-center rounded-lg border border-gold/50 bg-gold/10 text-2xl">
              🏟️
            </span>
            <div className="mr-auto">
              <h1 className="font-display text-2xl font-black uppercase">Arena de partidas</h1>
              <p className="text-sm text-muted-foreground">
                Escolha o desafio e comande o time do banco
              </p>
            </div>
            <p className="font-display text-xl font-black text-gold">
              🪙 {balance.toLocaleString("pt-BR")}
            </p>
          </header>
        ) : null}

        {!live ? (
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
            <Card className="border-primary/30 bg-card/85 backdrop-blur">
              <CardHeader>
                <CardTitle className="font-display uppercase">Escolha o modo</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 md:grid-cols-3">
                  {(Object.keys(MATCH_MODES) as MatchMode[]).map((key) => {
                    const info = MATCH_MODES[key];
                    const price =
                      key === "official" ? OFFICIAL_ENTRY_FEE : key === "x1" ? stake : 0;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => navigate({ to: "/match", search: { mode: key } })}
                        className={`min-h-44 rounded-xl border border-l-4 p-5 text-left transition hover:-translate-y-0.5 ${
                          mode === key
                            ? "border-primary border-l-gold bg-primary/20 shadow-[0_0_30px_rgba(157,77,255,0.35)]"
                            : "border-border bg-background/60 hover:border-primary/60"
                        }`}
                      >
                        <span className="block text-3xl">{info.emoji}</span>
                        <p className="mt-2 font-display text-lg font-bold uppercase text-foreground">
                          {info.label}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">{info.description}</p>
                        <Badge variant="outline" className="mt-3 text-xs">
                          {price === 0 ? "Grátis" : `🪙 ${price}`}
                        </Badge>
                      </button>
                    );
                  })}
                </div>

                {mode === "x1" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-muted-foreground">Aposta:</span>
                    {X1_MATCH_STAKES.map((value) => (
                      <Button
                        key={value}
                        size="sm"
                        variant={stake === value ? "default" : "outline"}
                        onClick={() => setStake(value)}
                      >
                        🪙 {value}
                      </Button>
                    ))}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    onClick={start}
                    className="h-12 bg-gradient-to-b from-[#ffb31f] to-[#d98200] px-10 font-display font-black uppercase text-[#1c1200] shadow-[0_0_30px_rgba(255,170,20,0.4)] hover:brightness-110"
                  >
                    {mode === "simulation" ? "Iniciar treino livre" : "Iniciar partida"}
                  </Button>
                  <Button variant="outline" asChild>
                    <Link to="/taticas">Ajustar táticas</Link>
                  </Button>
                  <span className="text-xs text-muted-foreground">Saldo: 🪙 {balance}</span>
                </div>
              </CardContent>
            </Card>

            <div className="max-w-2xl xl:max-h-[calc(100dvh-14rem)] xl:overflow-y-auto">
              <TeamInstructions
                instructions={instructions}
                starters={previewSquad}
                onChange={setInstructions}
                onSave={saveInstructions}
              />
            </div>
          </div>
        ) : (
          <MatchArena
            key={`${mode}-${live.stake}`}
            mode={mode}
            stake={live.stake}
            home={live.home}
            away={live.away}
            instructions={instructions}
            onInstructions={setInstructions}
            homeIdentity={identity}
            onFinish={handleFinish}
            onRestart={() => setLive(null)}
          />
        )}

        <MatchEntryModal
          open={modalOpen}
          mode={mode}
          cost={cost}
          balance={balance}
          stake={stake}
          onStake={setStake}
          onOpenChange={setModalOpen}
          onConfirm={confirmEntry}
          onFreeMode={() => {
            setModalOpen(false);
            navigate({ to: "/match", search: { mode: "simulation" } });
          }}
        />
      </div>
    </main>
  );
}
