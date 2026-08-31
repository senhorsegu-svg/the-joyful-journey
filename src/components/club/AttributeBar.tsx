import { cn } from "@/lib/utils";
import { attrColor } from "@/utils/playerProfile";

/** Barra de atributo com cor por faixa (verde 80+, azul 70-79, amarelo 60-69, vermelho <60). */
export function AttributeBar({
  label,
  value,
  delta,
}: {
  label: string;
  value: number;
  delta?: number | undefined;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-[11px]">
        <span className="truncate text-muted-foreground">{label}</span>
        <span className="flex items-center gap-1 font-semibold text-foreground">
          {value}
          {delta !== undefined && delta !== 0 ? (
            <span
              className={cn(
                "rounded px-1 text-[10px] font-bold",
                delta > 0 ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400",
              )}
            >
              {delta > 0 ? `+${delta}` : delta}
            </span>
          ) : null}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all", attrColor(value))} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
