/**
 * Clube salvo na conta. O servidor é a referência: o time é sorteado uma única vez por conta.
 * Regra de segurança: falha de leitura nunca vira "conta sem clube".
 */
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

import { sanitizeSave } from "./recovery";
import { adoptSave, currentSave, startNewClub, type GameSave } from "./store";

const OWNER_KEY = "fnft:owner";
let version = 0;
let lastSent = "";

const isExtra = (key: string) => key.startsWith("fnft:") && key !== OWNER_KEY;

function readExtras() {
  const extras: Record<string, string> = {};
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (key && isExtra(key)) extras[key] = window.localStorage.getItem(key) ?? "";
  }
  return extras;
}

function writeExtras(extras: unknown) {
  for (const key of Object.keys(readExtras())) window.localStorage.removeItem(key);
  if (!extras || typeof extras !== "object") return;
  for (const [key, value] of Object.entries(extras))
    if (isExtra(key) && typeof value === "string") window.localStorage.setItem(key, value);
}

const fingerprint = (save: GameSave) => JSON.stringify([save, readExtras()]);

async function fetchRow(userId: string) {
  const { data, error } = await supabase
    .from("game_saves")
    .select("state, extras, version")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function adoptRow(row: NonNullable<Awaited<ReturnType<typeof fetchRow>>>) {
  const save = sanitizeSave(row.state);
  if (!save) throw new Error("O clube salvo na conta não pôde ser lido. Nada foi alterado.");
  writeExtras(row.extras);
  await adoptSave(save);
  version = row.version;
  lastSent = fingerprint(save);
}

/** Ao entrar: usa o clube da conta; se ainda não existe, leva o deste navegador ou sorteia um. */
export async function openAccountClub(userId: string) {
  const row = await fetchRow(userId);
  if (row) await adoptRow(row);
  else {
    const owner = window.localStorage.getItem(OWNER_KEY);
    // o clube local só migra se não pertencer a outra conta
    let save = !owner || owner === userId ? await currentSave() : null;
    if (!save) {
      writeExtras({});
      save = await startNewClub();
    }
    const extras = readExtras();
    const { error } = await supabase
      .from("game_saves")
      .insert({ user_id: userId, state: save as unknown as Json, extras });
    if (error) {
      // outra aba criou primeiro: vale o que está no servidor
      const existing = await fetchRow(userId);
      if (!existing) throw new Error(error.message);
      await adoptRow(existing);
    } else {
      version = 1;
      lastSent = fingerprint(save);
    }
  }
  window.localStorage.setItem(OWNER_KEY, userId);
}

/** Envia o que mudou. Se outro aparelho salvou antes, carrega o dele em vez de sobrescrever. */
export async function syncAccountClub(userId: string): Promise<"igual" | "salvo" | "recarregado"> {
  const save = await currentSave();
  if (!save || !version) return "igual";
  const mark = fingerprint(save);
  if (mark === lastSent) return "igual";
  const { data, error } = await supabase
    .from("game_saves")
    .update({
      state: save as unknown as Json,
      extras: readExtras(),
      version: version + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("version", version)
    .select("version");
  if (error) throw new Error(error.message);
  if (!data.length) {
    const row = await fetchRow(userId);
    if (row) await adoptRow(row);
    return "recarregado";
  }
  version += 1;
  lastSent = mark;
  return "salvo";
}
