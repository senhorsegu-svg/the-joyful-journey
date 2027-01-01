import { Avatar } from "@/components/art/PlayerArt";
import { chemistry } from "@/utils/chemistry";
import { playerOverall } from "@/utils/clubTactics";
import type { MatchPlayer, MatchPositionGroup } from "@/utils/matchEngine";

/** Coluna lateral da tática: química, força por setor e destaque. */
export function TeamPanel({
  starters,
  formation,
  name,
}: {
  starters: MatchPlayer[];
  formation: string;
  name: string;
}) {
  const { total, bonus } = chemistry(starters, formation);
  const avg = (groups: MatchPositionGroup[]) => {
    const list = starters.filter((p) => groups.includes(p.group));
    return Math.round(list.reduce((n, p) => n + playerOverall(p), 0) / Math.max(1, list.length));
  };
  const star = [...starters].sort((a, b) => playerOverall(b) - playerOverall(a))[0];
  const color = total >= 80 ? "#34d399" : total >= 50 ? "#ffc86b" : "#fb7185";
  const panel = "rounded-xl border border-primary/30 bg-card/85 p-4 backdrop-blur";

  return (
    <aside className="space-y-4">
      <section className={panel}>
        <h2 className="font-display text-sm font-bold uppercase">Química do time</h2>
        <div
          className="mx-auto my-4 grid h-36 w-36 place-items-center rounded-full shadow-[0_0_35px_rgba(157,77,255,0.45)]"
          style={{ background: `conic-gradient(${color} ${total * 3.6}deg, #1b1f45 0)` }}
        >
          <span className="grid h-28 w-28 place-items-center rounded-full bg-card font-display text-4xl font-black">
            {total}
          </span>
        </div>
        <p className="text-center text-sm font-bold" style={{ color }}>
          {bonus ? `+${bonus} em finalização, passe e desarme` : "Sem bônus na partida"}
        </p>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Jogador na posição certa, com energia e com vizinhos também na posição. A partir de 50:
          +2. A partir de 80: +4.
        </p>
      </section>
      <section className={panel}>
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate font-bold">{name}</p>
          <p className="font-display text-3xl font-black text-primary">
            {avg(["GK", "DEF", "MID", "ATK"])}
          </p>
        </div>
        {(
          [
            ["ATA", avg(["ATK"]), "#fb7185"],
            ["MEI", avg(["MID"]), "#ffc86b"],
            ["DEF", avg(["GK", "DEF"]), "#34d399"],
          ] as const
        ).map(([label, value, tone]) => (
          <div key={label} className="mt-2 flex items-center gap-2 text-xs font-bold">
            <span className="w-8" style={{ color: tone }}>
              {label}
            </span>
            <span className="h-2 flex-1 overflow-hidden rounded bg-muted">
              <span className="block h-full" style={{ width: `${value}%`, background: tone }} />
            </span>
            <span className="w-6 text-right tabular-nums">{value}</span>
          </div>
        ))}
      </section>
      {star ? (
        <section className={`${panel} flex items-center gap-3`}>
          <Avatar id={star.id} className="h-14 w-14 rounded-lg bg-muted" />
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase text-gold">★ Seu destaque</p>
            <p className="truncate font-bold">{star.name}</p>
            <p className="text-xs text-muted-foreground">
              {star.position} · força {playerOverall(star)}
            </p>
          </div>
        </section>
      ) : null}
    </aside>
  );
}
