import type { Club, Player, Position, Tier } from "./types";

const FIRST = [
  "Ademir","Brunel","Caíco","Dorival","Emerson","Fabinho","Gilmar","Heitor","Iran","Juvenal",
  "Kauê","Lucão","Marcelo","Nivaldo","Odair","Pablo","Quirino","Ramiro","Saulo","Tadeu",
  "Ubirajara","Válber","Wesley","Ximenes","Yuri","Zezinho","Anselmo","Bartô","Cássio","Duílio",
];
const LAST = [
  "Andrade","Bessa","Camargo","Dutra","Estrela","Falcão","Guedes","Horta","Itaqui","Jardim",
  "Klein","Lobato","Moraes","Nogueira","Ozório","Peixoto","Quaresma","Rocha","Serrano","Tavares",
];
const CLUBS = [
  "Atlético Serrano","Grêmio Marítimo","União Palmares","Estrela do Norte","Real Cariri",
  "Sport Ipanema","Cruzeiro do Vale","Vila Nova FC","Náutico Aurora","Ferroviária Central",
];

function rnd(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

export function rollTier(): Tier {
  const r = Math.random();
  if (r < 0.75) return "base";
  if (r < 0.95) return "medio";
  return "craque";
}

const TIER_RANGE: Record<Tier, [number, number]> = {
  base: [40, 62],
  medio: [63, 76],
  craque: [77, 92],
};

export function generatePlayer(position?: Position, tier?: Tier): Player {
  const t = tier ?? rollTier();
  const pos = position ?? pick<Position>(["GOL", "ZAG", "LAT", "MEI", "ATA"]);
  const [lo, hi] = TIER_RANGE[t];
  const overall = rnd(lo, hi);
  const bias = (base: number, bonus: number) =>
    Math.max(30, Math.min(99, base + rnd(-6, 6) + bonus));

  const attributes = {
    pace: bias(overall, pos === "LAT" || pos === "ATA" ? 5 : -2),
    finishing: bias(overall, pos === "ATA" ? 7 : pos === "MEI" ? 0 : -12),
    passing: bias(overall, pos === "MEI" ? 7 : 0),
    defending: bias(overall, pos === "ZAG" || pos === "GOL" ? 8 : pos === "ATA" ? -14 : 0),
    physical: bias(overall, pos === "ZAG" ? 5 : 0),
  };

  return {
    id: crypto.randomUUID(),
    name: `${pick(FIRST)} ${pick(LAST)}`,
    position: pos,
    age: rnd(17, 34),
    tier: t,
    overall,
    attributes,
    stamina: rnd(85, 100),
    wear: rnd(0, 15),
    salary: Math.round(overall * overall * 0.12),
    value: Math.round(overall * overall * 3.5),
  };
}

const SQUAD_SHAPE: Position[] = [
  // cobre qualquer formação (até 3 ZAG, 2 LAT, 5 MEI e 3 ATA) com 1 reserva por posição
  "GOL","GOL","ZAG","ZAG","ZAG","ZAG","LAT","LAT","LAT","MEI","MEI","MEI","MEI","MEI","MEI","ATA","ATA","ATA","ATA",
];

export function generateSquad(): Player[] {
  return SQUAD_SHAPE.map((p) => generatePlayer(p));
}

/** Jovens da base que faltam para o elenco atingir o mínimo de cada posição. */
export function missingPlayers(squad: Player[]): Player[] {
  const have: Partial<Record<Position, number>> = {};
  for (const p of squad) have[p.position] = (have[p.position] ?? 0) + 1;
  return SQUAD_SHAPE.filter((position) => {
    const left = have[position] ?? 0;
    have[position] = left - 1;
    return left <= 0;
  }).map((position) => generatePlayer(position, "base"));
}

export function generateClub(name?: string): Club {
  return {
    id: crypto.randomUUID(),
    name: name ?? pick(CLUBS),
    coins: 25000,
    reputation: 40,
    stadiumLevel: 1,
    squad: generateSquad(),
    tactic: { posture: "equilibrio", formation: "4-4-2", intensity: 6 },
  };
}

/** O adversário nunca recebe o nome do clube do jogador. */
export function generateOpponent(clubName: string): Club {
  return generateClub(pick(CLUBS.filter((n) => n !== clubName)));
}

export { CLUBS };
