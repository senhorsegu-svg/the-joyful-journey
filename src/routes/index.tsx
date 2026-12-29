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

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-4">
            <section
              aria-labelledby="next-match"
              className="rounded-lg border border-border bg-card p-4"
            >
              <h1 id="next-match" className="font-display text-lg font-bold">
                Próximo jogo
              </h1>
              <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                {teams.map(({ team, value }, i) => (
                  <div
                    key={i}
                    className={`flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:text-left ${i ? "order-3 sm:flex-row-reverse sm:text-right" : ""}`}
                  >
                    <ClubBadge
                      identity={
                        i && !team.identity
                          ? { ...getIdentity(team), primary: "#9f1d2f", secondary: "#f8fafc" }
                          : getIdentity(team)
                      }
                      size={48}
                    />
                    <div className="min-w-0">
                      <p className="break-words font-display text-xl font-bold md:text-2xl">
                        {team.name}
                      </p>
                      <p className="text-sm text-muted-foreground">Força {value}</p>
                    </div>
                  </div>
                ))}
                <span className="order-2 font-display text-2xl text-muted-foreground">x</span>
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button asChild>
                  <Link to="/match" search={{ mode: "official" }}>
                    Jogar partida
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/taticas">Preparar tática</Link>
                </Button>
              </div>
            </section>

            <section className="rounded-lg border border-border bg-card">
              <div className="flex items-center justify-between px-4 py-3">
                <h2 className="font-display text-lg font-bold">Destaques do elenco</h2>
                <Link to="/elenco" className="text-sm text-primary hover:underline">
                  Ver elenco
                </Link>
              </div>
              <table className="w-full text-sm tabular-nums">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-y border-border">
                    <th className="px-4 py-2 text-left font-medium">Jogador</th>
                    <th className="px-2 text-right font-medium">Idade</th>
                    <th className="px-2 text-right font-medium">Força</th>
                    <th className="px-2 text-right font-medium">Forma</th>
                    <th className="hidden px-4 text-right font-medium sm:table-cell">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {[...club.squad]
                    .sort((a, b) => b.overall - a.overall)
                    .slice(0, 6)
                    .map((p) => (
                      <tr key={p.id} className="border-b border-border/50 last:border-0">
                        <td className="px-4 py-2">
                          <Link to="/jogador/$id" params={{ id: p.id }} className="hover:underline">
                            {p.name}
                          </Link>
                        </td>
                        <td className="px-2 text-right">{p.age}</td>
                        <td className="px-2 text-right font-bold">{p.overall}</td>
                        <td className="px-2 text-right">{Math.round(p.stamina)}%</td>
                        <td className="hidden px-4 text-right sm:table-cell">
                          {p.value.toLocaleString("pt-BR")}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </section>

            <section className="rounded-lg border border-border bg-card">
              <h2 className="px-4 py-3 font-display text-lg font-bold">Caixa de entrada</h2>
              {log.length === 0 ? (
                <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">
                  Jogue a primeira partida para receber notícias do clube.
                </p>
              ) : (
                <ul className="divide-y divide-border border-t border-border">
                  {log.slice(0, 6).map((line, i) => (
                    <li key={`${line}-${i}`} className="px-4 py-2 text-sm">
                      {line}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="space-y-4">
            <section className="rounded-lg border border-border bg-card p-4">
              <h2 className="font-display text-lg font-bold">Situação do clube</h2>
              <dl className="mt-2 divide-y divide-border text-sm">
                {[
                  ["Campanha", `${record.wins}V ${record.draws}E ${record.losses}D`],
                  ["Forma do elenco", `${stamina}%`],
                  ["Folha semanal", wages.toLocaleString("pt-BR")],
                  [
                    "Valor do elenco",
                    club.squad.reduce((n, p) => n + p.value, 0).toLocaleString("pt-BR"),
                  ],
                  ["Estádio", `Nível ${club.stadiumLevel}`],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3 py-2">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-medium tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <Card className="rounded-lg shadow-none">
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

            <Card className="rounded-lg shadow-none">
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
          </aside>
        </div>
      </div>
    </main>
  );
}
