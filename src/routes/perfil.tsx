import { syncAccountClub } from "@/lib/game/cloud";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { ClubBadge } from "@/components/club/ClubBadge";
import { ClubSettingsModal } from "@/components/club/ClubSettingsModal";
import { GameNav } from "@/components/game/GameNav";
import { supabase } from "@/integrations/supabase/client";
import { getIdentity } from "@/lib/game/identity";
import { useGame } from "@/lib/game/store";

export const Route = createFileRoute("/perfil")({ component: ProfilePage });

function ProfilePage() {
  const [save] = useGame();
  const [email, setEmail] = useState("");
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ""));
  }, []);
  if (!save) return <main className="min-h-screen bg-background p-8">Carregando o perfil…</main>;

  const { club, record } = save;
  const played = record.wins + record.draws + record.losses;
  const rate = played ? ((record.wins / played) * 100).toFixed(1) : "0.0";
  const n = (v: number) => v.toLocaleString("pt-BR");
  const sections: [string, [string, string][]][] = [
    [
      "Coleção",
      [
        ["Pacotes abertos", n(save.packsOpened ?? 0)],
        ["Jogadores", n(club.squad.length)],
        ["Craques", n(club.squad.filter((p) => p.overall >= 77).length)],
        ["Valor do elenco", n(club.squad.reduce((t, p) => t + p.value, 0))],
      ],
    ],
    [
      "Partidas oficiais",
      [
        ["Partidas", n(played)],
        ["V / E / D", `${record.wins} / ${record.draws} / ${record.losses}`],
        ["Aproveitamento de vitórias", `${rate}%`],
        ["Treinos feitos", n(save.trainingsUsed ?? 0)],
      ],
    ],
  ];

  return (
    <main className="stadium-bg min-h-screen bg-background px-4 py-4 md:px-8">
      <div className="mx-auto max-w-6xl space-y-4">
        <GameNav />
        <section className="flex flex-wrap items-center gap-5 rounded-xl border border-primary/30 border-l-4 border-l-gold bg-card/85 p-6 backdrop-blur">
          <span className="rounded-xl border border-primary/50 bg-primary/10 p-3 shadow-[0_0_30px_rgba(157,77,255,0.35)]">
            <ClubBadge identity={getIdentity(club)} size={72} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-black">{club.name}</h1>
            <p className="break-all text-muted-foreground">{email}</p>
            <p className="mt-2 font-bold text-gold">{n(club.coins)} moedas</p>
          </div>
          <button
            type="button"
            className="rounded-md border border-border px-4 py-2 text-sm hover:bg-accent"
            onClick={async () => {
              const { data } = await supabase.auth.getSession();
              if (data.session) await syncAccountClub(data.session.user.id).catch(() => undefined);
              await supabase.auth.signOut();
            }}
          >
            Sair da conta
          </button>
          <ClubSettingsModal
            identity={getIdentity(club)}
            trigger={
              <button
                type="button"
                className="rounded-md border border-border px-4 py-2 text-sm hover:bg-accent"
              >
                Editar clube
              </button>
            }
          />
        </section>
        {sections.map(([title, items]) => (
          <section
            key={title}
            className="space-y-3 rounded-xl border border-primary/30 bg-card/85 p-4 backdrop-blur"
          >
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted-foreground">
              {title}
            </h2>
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {items.map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg border border-border border-l-4 border-l-primary bg-background/60 p-4"
                >
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="font-display text-3xl font-black text-primary tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <div className="grid gap-4 md:grid-cols-3">
          {(
            [
              ["/elenco", "Ver elenco"],
              ["/taticas", "Ajustar táticas"],
              ["/formacao", "Abrir pacotes"],
            ] as const
          ).map(([to, label]) => (
            <Link
              key={to}
              to={to}
              className="rounded-xl border border-primary/30 bg-card/85 p-4 font-display font-bold uppercase hover:border-primary"
            >
              {label} ›
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
