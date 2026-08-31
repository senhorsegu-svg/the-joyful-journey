/** Custos em moedas dos serviços do auxiliar técnico (sinks da economia). */
export const COST_FULL_AUTO_TACTICS = 25;
export const COST_PRESET_TACTICS = 10;

export type ExpenseCategory = "TACTICAL_ASSISTANT";

export interface Transaction {
  type: "EXPENSE" | "INCOME";
  category: ExpenseCategory | string;
  amount: number;
  timestamp: number;
}
