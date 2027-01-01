/** Química: posição certa, energia e vizinhos entrosados. Calculada com dados que o jogo já tem. */
import { getFormation, tagPosition } from "./formations";
import type { MatchPlayer } from "./matchEngine";

export function chemistry(starters: MatchPlayer[], formationId?: string) {
  const slots = getFormation(formationId).slots;
  const exact = (i: number) => starters[i]?.position === tagPosition(slots[i]?.tag ?? "");
  // cada vaga se liga às duas mais próximas
  const links = new Map<string, [number, number]>();
  const near = slots.map((a, i) =>
    slots
      .map((b, j) => ({ j, d: Math.hypot(a.x - b.x, a.y - b.y) }))
      .filter(({ j }) => j !== i)
      .sort((p, q) => p.d - q.d)
      .slice(0, 2)
      .map(({ j }) => j),
  );
  near.forEach((list, i) =>
    list.forEach((j) => links.set(`${Math.min(i, j)}-${Math.max(i, j)}`, [i, j])),
  );
  const scores = slots.map((slot, i) => {
    const p = starters[i];
    if (!p) return 0;
    const place = exact(i) ? 6 : p.group === slot.group ? 3 : 0;
    const energy = p.stamina >= 80 ? 2 : p.stamina >= 60 ? 1 : 0;
    return place + energy + (near[i]!.every(exact) ? 2 : 0);
  });
  const total = Math.round((scores.reduce((n, s) => n + s, 0) / 110) * 100);
  /** pontos somados a finalização, passe e desarme na partida */
  const bonus = total >= 80 ? 4 : total >= 50 ? 2 : 0;
  return { scores, total, bonus, links: [...links.values()] };
}
