import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { MatchPlayer } from "@/utils/matchEngine";
import { getRole, ROLES_BY_GROUP, type PlayerRoleId } from "@/utils/playerRoles";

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
}: {
  player: MatchPlayer;
  onChange: (roleId: PlayerRoleId) => void;
  disabled?: boolean | undefined;
}) {
  const current = getRole(player.group, player.role);
  const options = ROLES_BY_GROUP[player.group];

  return (
    <div className="space-y-1">
      <Select value={current.id} onValueChange={(v) => onChange(v as PlayerRoleId)} disabled={!!disabled}>
        <SelectTrigger className="h-7 text-[11px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((r) => (
            <SelectItem key={r.id} value={r.id} className="text-xs">
              {r.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-[10px] leading-snug text-muted-foreground">{current.description}</p>
    </div>
  );
}
