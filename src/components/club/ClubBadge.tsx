import { cn } from "@/lib/utils";
import { crestPath, type ClubIdentity } from "@/lib/game/identity";

interface Props {
  identity: ClubIdentity;
  size?: number;
  className?: string;
}

/** Escudo reutilizável: imagem enviada ou vetor preset com as cores do clube. */
export function ClubBadge({ identity, size = 40, className }: Props) {
  const style = { width: size, height: size };

  if (identity.crestImage) {
    return (
      <img
        src={identity.crestImage}
        alt={`Escudo do ${identity.name}`}
        style={style}
        className={cn("shrink-0 rounded-md border object-cover", className)}
        // eslint-disable-next-line react/forbid-dom-props
      />
    );
  }

  return (
    <svg
      viewBox="0 0 100 100"
      style={style}
      role="img"
      aria-label={`Escudo do ${identity.name}`}
      className={cn("shrink-0", className)}
    >
      <path d={crestPath(identity.crestPreset)} fill={identity.primary} stroke={identity.secondary} strokeWidth={6} />
      <text
        x="50"
        y="56"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize="30"
        fontWeight="700"
        fill={identity.secondary}
      >
        {identity.shortTag}
      </text>
    </svg>
  );
}
