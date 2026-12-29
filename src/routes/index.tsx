import { createFileRoute, Link } from "@tanstack/react-router";

import { ClubBadge } from "@/components/club/ClubBadge";
import { GameNav } from "@/components/game/GameNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { sectorStrength } from "@/lib/game/engine";
import { getIdentity } from "@/lib/game/identity";
import type { Posture, Tactic } from "@/lib/game/types";
import { useGame } from "@/lib/game/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "The Joyful Journey" },
      {
        name: "description",
        content:
          "Gerencie seu clube fictício: elenco procedural, táticas ao vivo, centro de formação e economia interna.",
      },
      { property: "og:title", content: "The Joyful Journey" },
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

function ClubPage() {
  const [save, setSave] = useGame();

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

  const rival = sectorStrength(opponent.squad);
  const strength = (x: typeof sectors) =>
    Math.round((x.attack + x.midfield + x.defense + x.keeper) / 4);
  const stamina = Math.round(
    club.squad.reduce((sum, p) => sum + p.stamina, 0) / Math.max(1, club.squad.length),
  );
  const teams = [
    { team: club, value: strength(sectors) },
    { team: opponent, value: strength(rival) },
  ];

  return (
    <main className="min-h-screen bg-background px-4 py-4 md:px-8 md:py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <GameNav />

        <section
          aria-labelledby="next-match"
          className="rounded-2xl border border-border bg-[radial-gradient(ellipse_at_top,oklch(0.36_0.09_150),var(--card)_70%)] p-5 md:p-8"
        >
          <h1 id="next-match" className="text-center text-2xl font-bold">
            Próximo jogo
          </h1>
          <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            {teams.map(({ team, value }, i) => (
              <div
                key={i}
                className={`flex min-w-0 flex-col items-center gap-2 text-center ${i ? "order-3" : ""}`}
              >
                <ClubBadge
                  identity={
                    i && !team.identity
                      ? { ...getIdentity(team), primary: "#9f1d2f", secondary: "#f8fafc" }
                      : getIdentity(team)
                  }
                  size={72}
                />
                <p className="w-full break-words font-display text-xl font-bold md:text-3xl">
                  {team.name}
                </p>
                <p className="text-sm text-muted-foreground">Força {value}</p>
              </div>
            ))}
            <span className="order-2 font-display text-3xl font-bold text-muted-foreground">x</span>
          </div>
          <Button
            asChild
            size="lg"
            className="mx-auto mt-6 flex w-full max-w-xs font-display text-2xl"
          >
            <Link to="/match" search={{ mode: "official" }}>
              Jogar partida
            </Link>
          </Button>
        </section>

        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Campanha", `${record.wins}V ${record.draws}E ${record.losses}D`],
            ["Forma do elenco", `${stamina}%`],
            ["Folha semanal", wages.toLocaleString("pt-BR")],
            ["Estádio", `Nível ${club.stadiumLevel}`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-border bg-card p-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="grid gap-6 lg:grid-cols-3">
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
                    <span className="font-medium text-foreground">
                      {Math.round(value as number)}
                    </span>
                  </div>
                  <Progress value={value as number} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Últimos acontecimentos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {log.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Jogue a primeira partida para começar o histórico.
                </p>
              ) : (
                log.slice(0, 6).map((line, i) => (
                  <p key={`${line}-${i}`} className="text-sm text-muted-foreground">
                    {line}
                  </p>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
