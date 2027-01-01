import { Avatar } from "@/components/art/PlayerArt";
import { createFileRoute, Link } from "@tanstack/react-router";

import { ClubBadge } from "@/components/club/ClubBadge";
import { GameNav } from "@/components/game/GameNav";
import { Button } from "@/components/ui/button";
import { sectorStrength } from "@/lib/game/engine";
import { getIdentity } from "@/lib/game/identity";
import { useGame } from "@/lib/game/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "O Comandante" },
      {
        name: "description",
        content:
          "Gerencie seu clube fictício: elenco procedural, táticas ao vivo, centro de formação e economia interna.",
      },
      { property: "og:title", content: "O Comandante" },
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

function ClubPage() {
  const [save] = useGame();

  if (!save) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando clube…</p>
      </main>
    );
  }

  const { club, record, log } = save;
  const sectors = sectorStrength(club.squad);
  const wages = club.squad.reduce((sum, p) => sum + p.salary, 0);

  const strength = (x: typeof sectors) =>
    Math.round((x.attack + x.midfield + x.defense + x.keeper) / 4);
  const stamina = Math.round(
    club.squad.reduce((sum, p) => sum + p.stamina, 0) / Math.max(1, club.squad.length),
  );
  const star = [...club.squad].sort((a, b) => b.overall - a.overall)[0]!;
  const played = record.wins + record.draws + record.losses;
  const rate = played ? Math.round((record.wins / played) * 100) : 0;
  const n = (v: number) => v.toLocaleString("pt-BR");
  const box = "rounded-xl border border-primary/30 bg-card/85 backdrop-blur";
  const inner = "rounded-lg border border-border bg-background/60 p-4";
  const caption = "text-xs font-bold uppercase tracking-widest text-muted-foreground";

  return (
    <main
      className="min-h-screen bg-background bg-cover bg-fixed bg-center px-4 py-4 md:px-8 md:py-8"
      style={{
        backgroundImage:
          "linear-gradient(rgba(6,10,28,0.55), rgba(6,10,28,0.85)), url(/landing/estadio.jpg)",
      }}
    >
      <div className="mx-auto max-w-6xl space-y-5">
        <GameNav />

        <section className={`${box} space-y-4 p-4 md:p-5`}>
          <div className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg border border-gold/50 bg-gold/10 text-2xl text-gold">
              ♛
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-black uppercase md:text-2xl">
                O Comandante
              </h1>
              <p className="text-sm text-muted-foreground">
                Monte o time, leia o adversário e decida do banco
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className={`${inner} border-l-4 border-l-gold`}>
              <p className={caption}>Campanha</p>
              <p className="font-display text-3xl font-black tabular-nums">
                <span className="text-emerald-400">{record.wins}</span>-
                <span className="text-muted-foreground">{record.draws}</span>-
                <span className="text-rose-400">{record.losses}</span>
              </p>
              <p className="text-sm text-muted-foreground">V-E-D · {rate}% de vitórias</p>
            </div>
            <Link
              to="/jogador/$id"
              params={{ id: star.id }}
              className={`${inner} flex items-center gap-3 border-l-4 border-l-gold hover:border-primary`}
            >
              <Avatar id={star.id} className="h-14 w-14 shrink-0 rounded-lg bg-muted" />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase text-gold">★ Estrela</span>
                <span className="block truncate font-bold">{star.name}</span>
                <span className="text-xs text-muted-foreground">{star.position}</span>
              </span>
              <span className="rounded-lg bg-gold px-3 py-2 font-display text-xl font-black text-gold-foreground">
                {star.overall}
              </span>
            </Link>
            <div className={inner}>
              <p className={caption}>Últimas notícias</p>
              <p className="mt-1 line-clamp-3 text-sm">{log[0] ?? "Sem partidas por enquanto."}</p>
            </div>
            <div className={inner}>
              <p className={caption}>Condição do elenco</p>
              <p className="font-display text-3xl font-black text-primary">{stamina}%</p>
              <p className="text-sm text-muted-foreground">
                {club.squad.length} jogadores · folha {n(wages)}
              </p>
            </div>
          </div>

          <div className={`${inner} flex flex-wrap items-center justify-between gap-4`}>
            <div className="min-w-0">
              <p className={caption}>Próximo jogo</p>
              <p className="flex flex-wrap items-center gap-2 font-display text-lg font-bold">
                <ClubBadge identity={getIdentity(club)} size={28} />
                <span className="text-primary">{club.name}</span>
                <span className="text-muted-foreground">vs</span>
                <span>Adversário surpresa</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Força do seu time: {strength(sectors)}. O rival se revela no apito inicial.
              </p>
            </div>
            <Button
              asChild
              className="h-14 bg-gradient-to-b from-[#ffb31f] to-[#d98200] px-12 font-display text-lg font-black uppercase text-[#1c1200] shadow-[0_0_30px_rgba(255,170,20,0.4)] hover:brightness-110"
            >
              <Link to="/match" search={{ mode: "official" }}>
                ▷ Jogar
              </Link>
            </Button>
          </div>
        </section>

        <section className={`${box} flex flex-wrap items-center justify-between gap-4 p-4`}>
          <div>
            <h2 className="font-display text-lg font-bold uppercase">⚡ Partida rápida</h2>
            <p className="text-sm text-muted-foreground">
              Treino livre: teste táticas sem gastar moedas
            </p>
          </div>
          <Button asChild className="px-10 font-display uppercase">
            <Link to="/match" search={{ mode: "simulation" }}>
              ▷ Treinar
            </Link>
          </Button>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          {(
            [
              [
                "/formacao",
                "Pacotes da base",
                "Três jovens por pacote, com potencial",
                `${n(club.coins)} moedas`,
              ],
              ["/taticas", "Táticas e escalação", "Química, formação e instruções", "Ajustar"],
              ["/elenco", "Elenco", "Cartas, forma e valor de venda", `${club.squad.length}`],
              ["/perfil", "Perfil", "Estatísticas e identidade do clube", "Ver"],
            ] as const
          ).map(([to, title, text, tag]) => (
            <Link
              key={to}
              to={to}
              className={`${box} flex items-center justify-between gap-3 p-4 hover:border-primary`}
            >
              <span className="min-w-0">
                <span className="block font-display font-bold uppercase">{title}</span>
                <span className="text-sm text-muted-foreground">{text}</span>
              </span>
              <span className="shrink-0 font-bold text-gold">{tag} ›</span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
