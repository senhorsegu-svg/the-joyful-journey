import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { sectorStrength } from "@/lib/game/engine";
import type { Player, Posture, Tactic } from "@/lib/game/types";
import {
  RECOVERY_COST,
  SCOUT_COST,
  recoverSquad,
  resetSave,
  scoutPlayer,
  sellPlayer,
  upgradeStadium,
  useGame,
} from "@/lib/game/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Football NFT — Central do Clube" },
      {
        name: "description",
        content:
          "Gerencie seu clube fictício: elenco procedural, táticas ao vivo, centro de formação e economia interna.",
      },
      { property: "og:title", content: "Football NFT — Central do Clube" },
      {
        property: "og:description",
        content: "Simulação tática minuto a minuto com elenco gerado proceduralmente.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ClubPage,
});

const POSTURES: { value: Posture; label: string }[] = [
  { value: "retranca", label: "Retranca" },
  { value: "contra-ataque", label: "Contra-ataque" },
  { value: "equilibrio", label: "Equilíbrio" },
  { value: "ofensivo", label: "Ofensivo" },
  { value: "pressao-alta", label: "Pressão alta" },
];

const TIER_STYLE: Record<Player["tier"], string> = {
  base: "bg-muted text-muted-foreground",
  medio: "bg-secondary text-secondary-foreground",
  craque: "bg-primary text-primary-foreground",
};

function ClubPage() {
  const [save, setSave] = useGame();
  const [lastScout, setLastScout] = useState<string | null>(null);

  if (!save) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando clube…</p>
      </main>
    );
  }

  const { club, opponent, record, log } = save;
  const sectors = sectorStrength(club.squad);
  const wages = club.squad.reduce((sum, p) => sum + p.salary, 0);

  const updateTactic = (patch: Partial<Tactic>) =>
    setSave((s) => ({ ...s, club: { ...s.club, tactic: { ...s.club.tactic, ...patch } } }));

  return (
    <main className="min-h-screen bg-background px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Football NFT</p>
            <h1 className="text-3xl font-bold text-foreground md:text-4xl">{club.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {record.wins}V · {record.draws}E · {record.losses}D · Estádio nível {club.stadiumLevel}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-border px-4 py-2 text-right">
              <p className="text-xs text-muted-foreground">Moedas</p>
              <p className="text-xl font-semibold text-foreground">{club.coins.toLocaleString("pt-BR")}</p>
            </div>
            <Button asChild>
              <Link to="/partida">Jogar partida</Link>
            </Button>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Elenco ({club.squad.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {[...club.squad]
                .sort((a, b) => b.overall - a.overall)
                .map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2"
                  >
                    <span className="w-10 text-xs font-semibold text-muted-foreground">{p.position}</span>
                    <span className="min-w-40 flex-1 text-sm font-medium text-foreground">{p.name}</span>
                    <Badge className={TIER_STYLE[p.tier]}>{p.tier}</Badge>
                    <span className="text-sm text-muted-foreground">{p.age} anos</span>
                    <span className="text-sm font-semibold text-foreground">OVR {p.overall}</span>
                    <div className="w-24">
                      <Progress value={p.stamina} />
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        forma {p.stamina}% · desgaste {p.wear}%
                      </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => sellPlayer(p.id)}>
                      Vender ({Math.round(p.value * 0.95).toLocaleString("pt-BR")})
                    </Button>
                  </div>
                ))}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Tática</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Postura</Label>
                  <Select
                    value={club.tactic.posture}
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
                  <Label>Formação</Label>
                  <Select
                    value={club.tactic.formation}
                    onValueChange={(v) => updateTactic({ formation: v as Tactic["formation"] })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["4-4-2", "4-3-3", "5-3-2", "3-5-2"] as const).map((f) => (
                        <SelectItem key={f} value={f}>
                          {f}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Intensidade: {club.tactic.intensity}</Label>
                  <Slider
                    min={1}
                    max={10}
                    step={1}
                    value={[club.tactic.intensity]}
                    onValueChange={([v]) => updateTactic({ intensity: v ?? 6 })}
                  />
                  <p className="text-xs text-muted-foreground">
                    Intensidade alta aumenta pressão e desgaste do elenco.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Força por setor</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  ["Ataque", sectors.attack],
                  ["Meio-campo", sectors.midfield],
                  ["Defesa", sectors.defense],
                  ["Goleiro", sectors.keeper],
                ].map(([label, value]) => (
                  <div key={label as string}>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-medium text-foreground">{Math.round(value as number)}</span>
                    </div>
                    <Progress value={value as number} />
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Centro de formação</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Chances: 75% base · 20% médio · 5% craque. Custo {SCOUT_COST.toLocaleString("pt-BR")} moedas.
                </p>
                <Button
                  className="w-full"
                  onClick={() => {
                    const res = scoutPlayer();
                    setLastScout(
                      "error" in res
                        ? res.error
                        : `${res.player.name} — ${res.player.position} · OVR ${res.player.overall} (${res.player.tier})`,
                    );
                  }}
                >
                  Revelar jovem
                </Button>
                {lastScout ? <p className="text-sm text-foreground">{lastScout}</p> : null}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={recoverSquad}>
                    Recuperar ({RECOVERY_COST.toLocaleString("pt-BR")})
                  </Button>
                  <Button variant="outline" onClick={upgradeStadium}>
                    Estádio ({(club.stadiumLevel * 8000).toLocaleString("pt-BR")})
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Folha salarial semanal: {wages.toLocaleString("pt-BR")} moedas · próximo adversário: {opponent.name}
                </p>
                <Button variant="ghost" className="w-full" onClick={resetSave}>
                  Reiniciar carreira
                </Button>
              </CardContent>
            </Card>

            {log.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Histórico</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  {log.slice(0, 8).map((line, i) => (
                    <p key={`${line}-${i}`} className="text-xs text-muted-foreground">
                      {line}
                    </p>
                  ))}
                </CardContent>
              </Card>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}
