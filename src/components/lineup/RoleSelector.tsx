import { TRAIT_BONUS, traitOf } from "@/utils/traits";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { MatchPlayer } from "@/utils/matchEngine";
import { getRole, rolesForPlayer, slotFromTag, type PlayerRoleId } from "@/utils/playerRoles";

/** Badge compacto com a abreviação da função tática + tooltip explicativo. */
export function RoleBadge({ player }: { player: MatchPlayer }) {
  const role = getRole(player.group, player.role);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Badge variant="secondary" className="cursor-help px-1.5 py-0 text-[10px]">
          {role.abbr}
        </Badge>
      </PopoverTrigger>
      <PopoverContent className="w-64 text-xs">
        <p className="font-semibold text-foreground">{role.label}</p>
        <p className="mt-1 text-muted-foreground">{role.description}</p>
      </PopoverContent>
    </Popover>
  );
}

/** Seletor de função filtrado pela posição do jogador. */
export function RoleSelector({
  player,
  onChange,
  disabled,
  slotTag,
}: {
  player: MatchPlayer;
  onChange: (roleId: PlayerRoleId) => void;
  disabled?: boolean | undefined;
  /** Sigla da vaga (ZAG, LD, VOL...) para filtrar as funções de forma estrita. */
  slotTag?: string | undefined;
}) {
  const tag = slotTag ?? player.slotTag;
  const options = rolesForPlayer(player.group, tag);
  const base = getRole(player.group, player.role);
  const slot = slotFromTag(player.group, tag);
  // função salva incompatível com a vaga: cai na função padrão da vaga
  const current = options.some((r) => r.id === base.id) ? base : options[0]!;
  void slot;
  const trait = player.position ? traitOf(player.position, player.id) : null;

  return (
    <div className="space-y-1">
      <Select value={current.id} onValueChange={(v) => onChange(v as PlayerRoleId)} disabled={!!disabled}>
        <SelectTrigger className="h-7 text-[11px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((r) => (
            <SelectItem key={r.id} value={r.id} className="text-xs">
              {r.id === trait?.id ? `★ ${r.label}` : r.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-[10px] leading-snug text-muted-foreground">{current.description}</p>
      {trait ? (
        <p className={`text-[10px] font-bold ${current.id === trait.id ? "text-emerald-400" : "text-gold"}`}>
          {current.id === trait.id
            ? `★ Combina com a característica: +${TRAIT_BONUS} na partida`
            : `Característica: ${trait.label}`}
        </p>
      ) : null}
    </div>
  );
}
