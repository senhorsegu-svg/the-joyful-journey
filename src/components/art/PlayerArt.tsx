/** Retrato e carta desenhados a partir do id do jogador: nada de fotos reais. */
const SKINS = ["#f1c7a3", "#d9a47a", "#b07650", "#7d4e31", "#5a3825"];
const HAIRS = ["#15100d", "#3b2618", "#7a5230", "#c79a55", "#8b8f9c"];

function hash(id: string) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

export function Avatar({ id, className }: { id: string; className?: string }) {
  const h = hash(id);
  const skin = SKINS[h % 5]!;
  const hair = HAIRS[(h >> 3) % 5]!;
  const style = (h >> 6) % 4;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M8 64c2-14 12-19 24-19s22 5 24 19Z" fill="#7c3aed" />
      <path d="M25 45l7 8 7-8Z" fill="#f0f4ff" />
      <rect x="26" y="34" width="12" height="13" rx="5" fill={skin} />
      {style === 3 ? <circle cx="32" cy="22" r="19" fill={hair} /> : null}
      <ellipse cx="32" cy="26" rx="13" ry="15" fill={skin} />
      {style === 0 ? <path d="M19 24c0-18 26-18 26 0-4-6-8-8-13-8s-9 2-13 8Z" fill={hair} /> : null}
      {style === 1 ? (
        <path d="M18 27C16 6 44 5 46 22c-9 1-17-3-21-8-1 6-3 9-7 13Z" fill={hair} />
      ) : null}
      {style === 3 ? <path d="M20 21c3-8 21-8 24 0-7-3-17-3-24 0Z" fill={hair} /> : null}
      <circle cx="27" cy="27" r="1.6" fill="#1b1020" />
      <circle cx="37" cy="27" r="1.6" fill="#1b1020" />
      <path d="M27 34q5 3 10 0" stroke="#5b2a2a" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

export const TIER_FRAME = {
  base: "from-[#8b6cc9] to-[#3b2566]",
  medio: "from-[#9fc3ff] to-[#2c477f]",
  craque: "from-[#ffe28a] to-[#a86a12]",
} as const;

export const frameFor = (overall: number) =>
  overall >= 77 ? TIER_FRAME.craque : overall >= 63 ? TIER_FRAME.medio : TIER_FRAME.base;
