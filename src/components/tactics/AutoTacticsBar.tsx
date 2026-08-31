import { Flame, Shield, Sparkles, Wand2, Zap } from "lucide-react";
import { useState } from "react";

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
import type { AutoMode, AutoTacticsPlan } from "@/utils/tacticsAssistant";

interface Props {
  /** Roda o assistente e aplica o plano em preview (o campo 2D atualiza na hora). */
  onRun: (mode: AutoMode) => AutoTacticsPlan | null;
  onConfirm: () => void;
  onUndo: () => void;
}

const PRESETS: { mode: AutoMode; label: string; icon: typeof Shield }[] = [
  { mode: "retranca", label: "🛡️ Montar Melhor Retranca", icon: Shield },
  { mode: "contra-ataque", label: "⚡ Montar Melhor Contra-Ataque", icon: Zap },
  { mode: "ataque-total", label: "🔥 Montar Melhor Ataque Total", icon: Flame },
];

/** Barra de ações do assistente de tática automática + relatório. */
export function AutoTacticsBar({ onRun, onConfirm, onUndo }: Props) {
  const [plan, setPlan] = useState<AutoTacticsPlan | null>(null);
  const [open, setOpen] = useState(false);

  const run = (mode: AutoMode) => {
    const result = onRun(mode);
    if (!result) return;
    setPlan(result);
    setOpen(true);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => run("ideal")} className="gap-2">
          <Sparkles className="size-4" />
          Escalação Automática Ideal
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-2">
              <Wand2 className="size-4" />
              Presets rápidos
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel className="text-xs">Montagem automática por estilo</DropdownMenuLabel>
            {PRESETS.map((p) => (
              <DropdownMenuItem key={p.mode} className="text-xs" onSelect={() => run(p.mode)}>
                {p.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog
        open={open}
        onOpenChange={(o) => {
          // fechar pelo X equivale a manter o preview aplicado
          setOpen(o);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Relatório do Assistente</DialogTitle>
            <DialogDescription>
              O plano já está aplicado em pré-visualização no campo, nas funções e nas instruções. Confirme para
              salvar ou desfaça para voltar ao estado anterior.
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
                Você continua livre para ajustar qualquer jogador, função ou instrução depois de confirmar.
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
