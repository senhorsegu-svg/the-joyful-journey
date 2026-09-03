export type BingoCell = number | "FREE";
export type BingoMatrix = BingoCell[][];

const COLUMN_RANGES: Array<[number, number]> = [
  [1, 15], // B
  [16, 30], // I
  [31, 45], // N
  [46, 60], // G
  [61, 75], // O
];

function pickUnique(min: number, max: number, count: number): number[] {
  const pool: number[] = [];
  for (let n = min; n <= max; n += 1) pool.push(n);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, count);
}

/**
 * Cartela padrão de 75 bolas: 5x5, colunas B/I/N/G/O com 5 números únicos cada
 * e "FREE" no centro (linha 2, coluna N).
 */
export function generateBingoMatrix(): BingoMatrix {
  const columns = COLUMN_RANGES.map(([min, max], index) =>
    pickUnique(min, max, index === 2 ? 4 : 5).sort((a, b) => a - b),
  );

  const rows: BingoMatrix = [];
  for (let row = 0; row < 5; row += 1) {
    const line: BingoCell[] = [];
    for (let col = 0; col < 5; col += 1) {
      if (col === 2 && row === 2) {
        line.push("FREE");
        continue;
      }
      const offset = col === 2 && row > 2 ? row - 1 : row;
      line.push(columns[col]![offset]!);
    }
    rows.push(line);
  }
  return rows;
}

export const BINGO_HEADERS = ["B", "I", "N", "G", "O"] as const;
