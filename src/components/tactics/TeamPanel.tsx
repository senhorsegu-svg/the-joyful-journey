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
  const panel = "rounded-xl border border-primary/30 bg-card/85 p-3 backdrop-blur";

  return (
    <aside className="grid shrink-0 grid-cols-2 gap-3">
      <section className={panel}>
        <h2 className="font-display text-xs font-bold uppercase">Química</h2>
        <div className="mt-2 flex items-center gap-3">
          <div
            className="grid h-16 w-16 shrink-0 place-items-center rounded-full"
            style={{ background: `conic-gradient(${color} ${total * 3.6}deg, #1b1f45 0)` }}
          >
            <span className="grid h-12 w-12 place-items-center rounded-full bg-card font-display text-lg font-black">
              {total}
            </span>
          </div>
          <p
            className="text-xs font-bold"
            style={{ color }}
            title="Posição certa, energia e vizinhos na posição. A partir de 50: +2. A partir de 80: +4."
          >
            {bonus ? `+${bonus} em FIN, PAS e DEF` : "Sem bônus"}
          </p>
        </div>
      </section>
      <section className={panel}>
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-xs font-bold">{name}</p>
          <p className="font-display text-xl font-black text-primary">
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
          <div key={label} className="mt-1 flex items-center gap-2 text-[11px] font-bold">
            <span className="w-7" style={{ color: tone }}>
              {label}
            </span>
            <span className="h-1.5 flex-1 overflow-hidden rounded bg-muted">
              <span className="block h-full" style={{ width: `${value}%`, background: tone }} />
            </span>
            <span className="w-5 text-right tabular-nums">{value}</span>
          </div>
        ))}
      </section>
      {star ? (
        <p className={`${panel} col-span-2 truncate !py-2 text-xs`}>
          <b className="text-gold">★ Destaque:</b> {star.name} · {star.position} · força{" "}
          {playerOverall(star)}
        </p>
      ) : null}
    </aside>
  );
}
