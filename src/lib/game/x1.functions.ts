// ETAPA 3 — fronteira RPC do X1. Handlers finos: toda a regra vive em x1.server.ts.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const attributeSchema = z.number().min(0).max(100);

const playerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  position: z.enum(["GOL", "ZAG", "LAT", "MEI", "ATA"]),
  age: z.number().int().min(15).max(45),
  tier: z.enum(["base", "medio", "craque"]),
  overall: attributeSchema,
  attributes: z.object({
    pace: attributeSchema,
    finishing: attributeSchema,
    passing: attributeSchema,
    defending: attributeSchema,
    physical: attributeSchema,
  }),
  stamina: attributeSchema,
  wear: attributeSchema,
  salary: z.number().min(0),
  value: z.number().min(0),
});

const tacticSchema = z.object({
  posture: z.enum(["retranca", "contra-ataque", "equilibrio", "ofensivo", "pressao-alta"]),
  formation: z.enum(["4-4-2", "4-3-3", "5-3-2", "3-5-2"]),
  intensity: z.number().int().min(1).max(10),
});

const clubSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  coins: z.number().min(0),
  reputation: z.number().min(0).max(100),
  stadiumLevel: z.number().int().min(1).max(10),
  squad: z.array(playerSchema).min(11).max(30),
  tactic: tacticSchema,
});

const sessionSchema = z.object({
  matchId: z.string().uuid(),
  sessionToken: z.string().uuid(),
});

const commandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SET_POSTURE"), posture: tacticSchema.shape.posture }),
  z.object({ type: z.literal("SET_FORMATION"), formation: tacticSchema.shape.formation }),
  z.object({ type: z.literal("SET_INTENSITY"), intensity: z.number().int().min(1).max(10) }),
  z.object({ type: z.literal("SUBSTITUTE"), outPlayerId: z.string().min(1), inPlayerId: z.string().min(1) }),
]);

/** Abre a partida: stake e elencos entram aqui e nunca mais vêm do cliente. */
export const openX1Match = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ home: clubSchema, away: clubSchema, stake: z.number().int().positive().max(1_000_000) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { openMatch } = await import("./x1.server");
    return openMatch(data);
  });

/** Sincronização minuto a minuto (equivalente ao MATCH_SYNC do WebSocket). */
export const syncX1Match = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => sessionSchema.parse(input))
  .handler(async ({ data }) => {
    const { syncMatch } = await import("./x1.server");
    return syncMatch(data.matchId, data.sessionToken);
  });

/** Comando tático: whitelist + rate limit + aplicação no minuto seguinte. */
export const sendX1Command = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => sessionSchema.extend({ command: commandSchema }).parse(input))
  .handler(async ({ data }) => {
    const { applyCommand } = await import("./x1.server");
    return applyCommand(data.matchId, data.sessionToken, data.command);
  });

/** Liquidação: valor calculado no servidor, idempotente. */
export const closeX1Match = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => sessionSchema.parse(input))
  .handler(async ({ data }) => {
    const { closeMatch } = await import("./x1.server");
    return closeMatch(data.matchId, data.sessionToken);
  });
