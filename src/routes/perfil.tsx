import { createFileRoute } from "@tanstack/react-router";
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
    <main className="min-h-screen bg-background px-4 py-4 md:px-8 md:py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <GameNav />
        <section className="flex flex-wrap items-center gap-5 rounded-xl border border-primary/30 bg-card p-6">
          <span className="rounded-xl border border-primary/50 bg-primary/10 p-3 shadow-[0_0_30px_rgba(157,77,255,0.35)]">
            <ClubBadge identity={getIdentity(club)} size={72} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-black">{club.name}</h1>
            <p className="break-all text-muted-foreground">{email}</p>
            <p className="mt-2 font-bold text-gold">{n(club.coins)} moedas</p>
          </div>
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
          <section key={title} className="space-y-3">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted-foreground">
              {title}
            </h2>
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {items.map(([label, value]) => (
                <div key={label} className="rounded-lg border border-border bg-card p-4">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="font-display text-xl font-bold text-primary tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </main>
  );
}
