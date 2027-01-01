import { Coins, Flame, Shield, Sparkles, Wand2, Zap } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { COST_FULL_AUTO_TACTICS, COST_PRESET_TACTICS } from "@/config/economy";
import { spendCoins, useGame } from "@/lib/game/store";
import type { AutoMode, AutoTacticsPlan } from "@/utils/tacticsAssistant";

interface Props {
  /** Roda o assistente e aplica o plano em preview (o campo 2D atualiza na hora). */
  onRun: (mode: AutoMode) => AutoTacticsPlan | null;
  onConfirm: () => void;
  onUndo: () => void;
}

const PRESETS: { mode: AutoMode; label: string; icon: typeof Shield }[] = [
  { mode: "retranca", label: "🛡️ Retranca Rápida", icon: Shield },
  { mode: "contra-ataque", label: "⚡ Contra-Ataque Rápido", icon: Zap },
  { mode: "ataque-total", label: "🔥 Ataque Total Rápido", icon: Flame },
];

const costOf = (mode: AutoMode) =>
  mode === "ideal" ? COST_FULL_AUTO_TACTICS : COST_PRESET_TACTICS;

/** Barra de ações do assistente de tática automática (pago) + relatório. */
export function AutoTacticsBar({ onRun, onConfirm, onUndo }: Props) {
  const [save] = useGame();
  const [plan, setPlan] = useState<AutoTacticsPlan | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<AutoMode | null>(null);

  const coins = save?.club.coins ?? 0;
  const pendingCost = pending ? costOf(pending) : 0;
  const canAfford = coins >= pendingCost;

  const request = (mode: AutoMode) => {
    if (coins < costOf(mode)) {
      toast.error("Saldo insuficiente de moedas", {
        description: "Ganhe partidas X1 ou venda atletas no mercado para recarregar.",
        action: {
          label: "Ir ao X1",
          onClick: () => {
            window.location.href = "/match?mode=x1";
          },
        },
      });
      return;
    }
    setPending(mode);
  };

  const pay = () => {
    if (!pending) return;
    const cost = costOf(pending);
    const paid = spendCoins(cost, "TACTICAL_ASSISTANT", "Relatório do auxiliar técnico");
    if ("error" in paid) {
      toast.error("Saldo insuficiente de moedas", {
        description: "Ganhe partidas X1 ou venda atletas no mercado para recarregar.",
      });
      return;
    }
    const result = onRun(pending);
    setPending(null);
    if (!result) return;
    toast.success(`🪙 ${cost} Moedas debitadas!`, {
      description: "O auxiliar técnico ajustou sua equipe com sucesso.",
    });
    setPlan(result);
    setOpen(true);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => request("ideal")} className="gap-2">
          <Sparkles className="size-4" />
          Escalação Ideal (🪙 {COST_FULL_AUTO_TACTICS})
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-2">
              <Wand2 className="size-4" />
              Presets rápidos (🪙 {COST_PRESET_TACTICS})
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel className="text-xs">
              Montagem automática por estilo
            </DropdownMenuLabel>
            {PRESETS.map((p) => (
              <DropdownMenuItem key={p.mode} className="text-xs" onSelect={() => request(p.mode)}>
                {p.label} (🪙 {COST_PRESET_TACTICS})
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Badge variant="secondary" className="gap-1">
          <Coins className="size-3" />
          {coins.toLocaleString("pt-BR")} moedas
        </Badge>
      </div>

      {/* Confirmação de pagamento */}
      <Dialog open={pending !== null} onOpenChange={(o) => !o && setPending(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Contratar Relatório do Auxiliar Técnico</DialogTitle>
            <DialogDescription>
              Deseja pagar <strong>{pendingCost} Moedas</strong> para analisar o plantel e
              configurar a melhor estratégia automaticamente?
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
            Saldo Atual: <strong>{coins.toLocaleString("pt-BR")} Moedas</strong> ➔ Saldo Final:{" "}
            <strong>{Math.max(0, coins - pendingCost).toLocaleString("pt-BR")} Moedas</strong>
          </div>
          {!canAfford ? (
            <p className="text-xs text-destructive">
              Saldo insuficiente de moedas. Ganhe partidas X1 ou venda atletas no mercado para
              recarregar.
            </p>
          ) : null}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancelar
            </Button>
            <Button onClick={pay} disabled={!canAfford}>
              Confirmar e Pagar 🪙 {pendingCost}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Relatório do Assistente</DialogTitle>
            <DialogDescription>
              O plano já está aplicado em pré-visualização no campo, nas funções e nas instruções.
              Confirme para salvar ou desfaça para voltar ao estado anterior.
            </DialogDescription>
          </DialogHeader>

          {plan ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Badge>{plan.formation}</Badge>
                <Badge variant="secondary">{plan.strategyName}</Badge>
                <Badge variant="outline">Capitão: {plan.captainName}</Badge>
              </div>
              <ul className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
                {plan.report.map((line) => (
                  <li key={line} className="flex gap-2 text-xs text-muted-foreground">
                    <span className="text-primary">•</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-muted-foreground">
                Você continua livre para ajustar qualquer jogador, função ou instrução depois de
                confirmar.
              </p>
            </div>
          ) : null}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                onUndo();
                setOpen(false);
              }}
            >
              Desfazer
            </Button>
            <Button
              onClick={() => {
                onConfirm();
                setOpen(false);
              }}
            >
              Confirmar e Aplicar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
