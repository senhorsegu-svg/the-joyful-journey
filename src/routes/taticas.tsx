import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { GameNav } from "@/components/game/GameNav";
import { RoleSelector } from "@/components/lineup/RoleSelector";
import { BenchPanel, FormationPitch } from "@/components/tactics/FormationPitch";
import { TeamInstructions } from "@/components/tactics/TeamInstructions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getIdentity } from "@/lib/game/identity";
import { useGame } from "@/lib/game/store";
import {
  loadClubTactics,
  playerOverall,
  saveSetup,
  saveSquad,
  setPlayerRole,
  shirtNumber,
  type ClubTacticSetup,
} from "@/utils/clubTactics";
import { FORMATIONS, getFormation, positionFit, type FormationId } from "@/utils/formations";
import type { MatchPlayer } from "@/utils/matchEngine";
import type { PlayerRoleId } from "@/utils/playerRoles";
import {
  DEFAULT_INSTRUCTIONS,
  saveInstructions,
  type TeamInstructions as Instructions,
} from "@/utils/teamInstructions";

export const Route = createFileRoute("/taticas")({
  head: () => ({
    meta: [
      { title: "Táticas & Escalação — central tática do clube" },
      {
        name: "description",
        content:
          "Monte a formação no campo interativo, troque posições, faça substituições, defina funções individuais e todas as instruções da equipe antes da partida.",
      },
      { property: "og:title", content: "Táticas & Escalação — central tática do clube" },
      {
        property: "og:description",
        content: "Campo 2D interativo com 6 formações, banco de reservas, funções individuais e instruções da equipe.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TacticsHub,
});

function TacticsHub() {
  const [save] = useGame();
  const identity = save ? getIdentity(save.club) : null;

  const [squad, setSquad] = useState<MatchPlayer[]>([]);
  const [setup, setSetup] = useState<ClubTacticSetup | null>(null);
  const [instructions, setInstructions] = useState<Instructions>(DEFAULT_INSTRUCTIONS);
  const [dirty, setDirty] = useState(false);

  // estado persistido é lido após a hidratação (localStorage)
  useEffect(() => {
    const state = loadClubTactics();
    setSquad(state.squad);
    setSetup(state.setup);
    setInstructions(state.instructions);
  }, []);

  const formation = getFormation(setup?.formation);
  const byId = useMemo(() => new Map(squad.map((p) => [p.id, p])), [squad]);
  const starters = useMemo(
    () => (setup?.starters ?? []).map((id) => byId.get(id)).filter((p): p is MatchPlayer => !!p),
    [setup, byId],
  );
  const benchPlayers = useMemo(
    () => (setup?.bench ?? []).map((id) => byId.get(id)).filter((p): p is MatchPlayer => !!p),
    [setup, byId],
  );

  const changeFormation = (id: FormationId) => {
    if (!setup) return;
    const next = getFormation(id);
    const pool = setup.starters.map((sid) => byId.get(sid)).filter((p): p is MatchPlayer => !!p);
    const ordered: string[] = [];
    // reencaixa os mesmos 11 nas novas vagas, priorizando quem joga na linha
    for (const slot of next.slots) {
      const idx = pool.findIndex((p) => p.group === slot.group);
      const pick = idx >= 0 ? pool.splice(idx, 1)[0] : undefined;
      ordered.push(pick ? pick.id : "");
    }
    const leftovers = pool.map((p) => p.id);
    const filled = ordered.map((id2) => id2 || (leftovers.shift() ?? ""));
    setSetup({ ...setup, formation: id, starters: filled });
    setDirty(true);
  };

  const swapStarters = (a: number, b: number) => {
    if (!setup) return;
    const next = [...setup.starters];
    const tmp = next[a]!;
    next[a] = next[b]!;
    next[b] = tmp;
    setSetup({ ...setup, starters: next });
    setDirty(true);
  };

  const substitute = (slotIndex: number, benchId: string) => {
    if (!setup) return;
    const outId = setup.starters[slotIndex]!;
    const starters2 = [...setup.starters];
    starters2[slotIndex] = benchId;
    const bench2 = setup.bench.map((id) => (id === benchId ? outId : id));
    setSetup({ ...setup, starters: starters2, bench: bench2 });
    setDirty(true);
  };

  const promote = (id: string) => {
    if (!setup) return;
    const bench2 = [id, ...setup.bench.filter((b) => b !== id)];
    setSetup({ ...setup, bench: bench2 });
    setDirty(true);
  };

  const changeRole = (playerId: string, role: PlayerRoleId) => {
    setSquad((prev) => setPlayerRole(prev, playerId, role));
    setDirty(true);
  };

  const saveAll = () => {
    if (!setup) return;
    saveSquad(squad);
    saveSetup(setup);
    saveInstructions(instructions);
    setDirty(false);
    toast.success("Tática principal salva", {
      description: "Formação, banco, funções e instruções serão carregados em qualquer modo de partida.",
    });
  };

  const outOfPosition = starters.filter(
    (p, i) => formation.slots[i] && positionFit(formation.slots[i]!.group, p.group) !== "ok",
  ).length;

  if (!setup) {
    return (
      <main className="min-h-screen bg-background">
        <GameNav />
        <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
          <p className="text-sm text-muted-foreground">Carregando tática do clube…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <GameNav />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-foreground">Táticas &amp; Escalação</h1>
            <p className="text-sm text-muted-foreground">
              {identity?.name ?? "Seu clube"} · prepare formação, funções e instruções antes de entrar em campo.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {outOfPosition > 0 ? (
              <Badge variant="destructive">{outOfPosition} fora de posição</Badge>
            ) : (
              <Badge variant="secondary">Escalação equilibrada</Badge>
            )}
            <Button onClick={saveAll} disabled={!dirty}>
              {dirty ? "Salvar tática principal" : "Tática salva"}
            </Button>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
          <Card className="border-emerald-500/20">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="text-base">Formação</CardTitle>
                <Select value={setup.formation} onValueChange={(v) => changeFormation(v as FormationId)}>
                  <SelectTrigger className="h-8 w-[130px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FORMATIONS.map((f) => (
                      <SelectItem key={f.id} value={f.id} className="text-xs">
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <p className="text-[11px] text-muted-foreground">{formation.desc}</p>
            </CardHeader>
            <CardContent>
              <FormationPitch
                formation={formation}
                squad={squad}
                starters={setup.starters}
                bench={setup.bench}
                onSwapStarters={swapStarters}
                onSubstitute={substitute}
              />
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Tabs defaultValue="funcoes">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="funcoes" className="text-xs">
                  Funções Individuais
                </TabsTrigger>
                <TabsTrigger value="equipe" className="text-xs">
                  Instruções da Equipe
                </TabsTrigger>
              </TabsList>

              <TabsContent value="funcoes" className="mt-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Funções individuais dos 11 titulares</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {starters.map((p, i) => {
                      const slot = formation.slots[i];
                      const fit = slot ? positionFit(slot.group, p.group) : "ok";
                      return (
                        <div
                          key={p.id}
                          className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-[1fr_minmax(0,240px)]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              #{shirtNumber(squad, p.id)} {p.name}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Vaga {slot?.tag ?? "—"} · natural {p.group} · OVR {playerOverall(p)}
                              {fit !== "ok" ? (
                                <span className={fit === "ruim" ? "text-destructive" : "text-amber-500"}>
                                  {" "}
                                  · {fit === "ruim" ? "fora de posição" : "adaptado"}
                                </span>
                              ) : null}
                            </p>
                          </div>
                          <RoleSelector player={p} onChange={(role) => changeRole(p.id, role)} />
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="equipe" className="mt-4">
                <TeamInstructions
                  instructions={instructions}
                  starters={starters}
                  onChange={(ins) => {
                    setInstructions(ins);
                    setDirty(true);
                  }}
                  onSave={(ins) => {
                    setInstructions(ins);
                    saveInstructions(ins);
                  }}
                />
              </TabsContent>
            </Tabs>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Banco de reservas</CardTitle>
                <Label className="text-[11px] font-normal text-muted-foreground">
                  Os 7 primeiros ficam disponíveis para substituição na partida.
                </Label>
              </CardHeader>
              <CardContent>
                <BenchPanel bench={benchPlayers} squad={squad} onPromote={promote} />
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
