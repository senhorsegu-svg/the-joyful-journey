import { useEffect, useMemo, useRef, useState } from "react";

import type { EventPlay } from "@/utils/matchEngine";
import { drawBall3D, drawPitch3D, drawPlayer3D } from "./view3d";
import type { Anim, CameraView } from "./stadium3d";
import { advanceFlow, newFlow, startAttack } from "./flow";
import { lastChance } from "./lastChance";

import type { MatchPlayer, MatchSim, MatchTeam } from "@/utils/matchEngine";
import { getRole, type RoleBehavior } from "@/utils/playerRoles";
import { pitchShape } from "@/utils/teamInstructions";

interface Dot {
  id: string;
  number: number;
  group: MatchPlayer["group"];
  side: "home" | "away";
  /** posição base (0..1 no comprimento, 0..1 na largura) na perspectiva do próprio time */
  bx: number;
  by: number;
  x: number;
  y: number;
  seed: number;
  vx?: number;
  vy?: number;
  name: string;
  /** ciclo de corrida usado na visão 3D */
  step?: number;
  px?: number;
  py?: number;
  /** abreviação da função tática, exibida sob o dot */
  roleAbbr: string;
  behavior: RoleBehavior;
}

type StepKind = "pass" | "carry" | "shot" | "clear" | "reset";

interface Step {
  kind: StepKind;
  tx: number;
  ty: number;
  /** velocidade em unidades normalizadas por segundo */
  speed: number;
  /** pausa (ms) ao chegar no alvo */
  dwell: number;
  /** fase para o posicionamento dos jogadores */
  phase: "buildup" | "progression" | "climax" | "transition";
  /** lado que tem a posse durante o passo */
  side: "home" | "away";
  /** jogador que corre para receber (ou que finaliza) neste passo */
  actor?: string | undefined;
}

interface Play {
  defenderId?: string | undefined;
  eventId: string;
  side: "home" | "away";
  outcome: "gol" | "defesa" | "desarme" | "fora";
  steps: Step[];
  idx: number;
  /** timestamp em que o passo atual terminou (para o dwell) */
  arrivedAt: number | null;
  celebrateUntil: number;
}

const GROUP_LANE: Record<MatchPlayer["group"], number> = {
  GK: 0.05,
  DEF: 0.24,
  MID: 0.45,
  ATK: 0.68,
};

/** Distribui os titulares em faixas por setor, criando pontos de ancoragem da formação. */
function buildDots(team: MatchTeam, side: "home" | "away"): Dot[] {
  const groups: MatchPlayer["group"][] = ["GK", "DEF", "MID", "ATK"];
  const dots: Dot[] = [];
  let number = 1;
  for (const group of groups) {
    const line = team.starters.filter((p) => p.group === group);
    line.forEach((p, i) => {
      const spread = line.length === 1 ? 0.5 : 0.14 + (i / (line.length - 1)) * 0.72;
      const lane = GROUP_LANE[group] + (i % 2 === 0 ? 0 : 0.04);
      const bx = side === "home" ? lane : 1 - lane;
      const role = getRole(group, p.role);
      dots.push({
        id: p.id,
        number: number++,
        group,
        side,
        bx,
        by: spread,
        x: bx,
        y: spread,
        seed: Math.random() * Math.PI * 2,
        name: p.name,
        roleAbbr: role.abbr,
        behavior: role.behavior,
      });
    });
  }
  return dots;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Converte uma coordenada "avanço no próprio ataque" (0=defesa, 1=gol adversário) em x absoluto. */
function ax(side: "home" | "away", advance: number) {
  return side === "home" ? advance : 1 - advance;
}

/**
 * Monta a sequência de fases da jogada: saída de bola -> progressão -> desfecho.
 * O desfecho depende do resultado calculado pelo match engine.
 */

function drawPitch(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#186b3a";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.045)";
  const stripes = 10;
  for (let i = 0; i < stripes; i += 2) ctx.fillRect((w / stripes) * i, 0, w / stripes, h);

  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = Math.max(1, w * 0.0022);
  const pad = w * 0.03;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  ctx.beginPath();
  ctx.moveTo(w / 2, pad);
  ctx.lineTo(w / 2, h - pad);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, h * 0.14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, w * 0.005, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fill();

  const boxW = w * 0.14;
  const boxH = h * 0.55;
  const smallW = w * 0.055;
  const smallH = h * 0.28;
  const goalH = h * 0.16;
  for (const left of [true, false]) {
    const x = left ? pad : w - pad - boxW;
    ctx.strokeRect(x, (h - boxH) / 2, boxW, boxH);
    const sx = left ? pad : w - pad - smallW;
    ctx.strokeRect(sx, (h - smallH) / 2, smallW, smallH);
    ctx.beginPath();
    ctx.arc(left ? pad + boxW * 0.72 : w - pad - boxW * 0.72, h / 2, w * 0.004, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.rect(left ? pad - w * 0.014 : w - pad, (h - goalH) / 2, w * 0.014, goalH);
    ctx.stroke();
  }

  const r = w * 0.02;
  const corners: [number, number, number][] = [
    [pad, pad, 0],
    [w - pad, pad, Math.PI / 2],
    [w - pad, h - pad, Math.PI],
    [pad, h - pad, -Math.PI / 2],
  ];
  for (const [cx, cy, start] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

export function Pitch2D({
  sim,
  homeColor = "#2563eb",
  awayColor = "#dc2626",
  pace = 1,
  onResolve,
}: {
  sim: MatchSim;
  homeColor?: string;
  awayColor?: string;
  /** multiplicador de velocidade da animação */
  pace?: number;
  /** chamado quando o desfecho do lance aparece no campo */
  onResolve?: (eventId: string) => void;
}) {
  const [three, setThree] = useState(true);
  const [camera, setCamera] = useState<CameraView>("diagonal");
  const [zoom, setZoom] = useState(1.2);
  const celebrateRef = useRef({ side: "", until: 0 });
  const bounceRef = useRef({ key: "", at: 0 });
  useEffect(() => stadiumRef.current?.setCamera(camera, zoom));
  const optsRef = useRef({ three, pace, onResolve });
  optsRef.current = { three, pace, onResolve };
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef(sim);
  simRef.current = sim;

  const starterKey = useMemo(
    () =>
      [...sim.home.starters, ...sim.away.starters].map((p) => `${p.id}:${p.role ?? ""}`).join("|"),
    [sim.home.starters, sim.away.starters],
  );

  const dotsRef = useRef<Dot[]>([]);
  useEffect(() => {
    dotsRef.current = [...buildDots(sim.home, "home"), ...buildDots(sim.away, "away")];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [starterKey]);

  const ballRef = useRef({ x: 0.5, y: 0.5 });
  const flightRef = useRef({ key: "", total: 0 });
  const camRef = useRef(0.5);
  const glRef = useRef<HTMLCanvasElement>(null);
  const stadiumRef = useRef<Awaited<ReturnType<typeof import("./stadium3d").createStadium>> | null>(
    null,
  );
  const [webgl, setWebgl] = useState<boolean | null>(null); // null = carregando
  const loadingRef = useRef(true);
  loadingRef.current = webgl === null;

  // o Three.js só é baixado na tela de partida; sem WebGL fica o desenho em perspectiva
  useEffect(() => {
    let cancelled = false;
    import("./stadium3d")
      .then(async ({ createStadium }) => {
        if (cancelled || !glRef.current) return;
        const stadium = await createStadium(glRef.current);
        if (cancelled) return stadium.dispose();
        stadiumRef.current = stadium;
        setWebgl(true);
      })
      .catch(() => setWebgl(false));
    return () => {
      cancelled = true;
      stadiumRef.current?.dispose();
      stadiumRef.current = null;
    };
  }, []);
  const playRef = useRef<Play | null>(null);
  const flowRef = useRef(newFlow());
  const lastEventRef = useRef<string>("");
  const lastFrameRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf = 0;

    const render = (time: number) => {
      const current = simRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      // no celular o campo fica mais alto (3:2) para os jogadores não se amontoarem
      const h = w * (w < 600 ? 2 / 3 : 9 / 16);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.height = `${h}px`;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const { three, pace, onResolve } = optsRef.current;
      ctx.save();
      if (three) {
        // câmera aproximada que acompanha a bola na horizontal
        const zoom = w < 600 ? 1.45 : 1.25;
        camRef.current += (clamp(ballRef.current.x, 0, 1) - camRef.current) * 0.04;
        const half = w / (2 * zoom);
        const focus = clamp(w / 2 + (camRef.current - 0.5) * w * 0.8, half, w - half);
        ctx.translate(w / 2 - focus * zoom, -h * (zoom - 1) * 0.55);
        ctx.scale(zoom, zoom);
        // enquanto o 3D carrega, não mostra o desenho reserva
        if (!loadingRef.current) drawPitch3D(ctx, w, h);
        else ctx.clearRect(0, 0, w, h);
      } else drawPitch(ctx, w, h);

      const dt = lastFrameRef.current
        ? Math.min(0.05, (time - lastFrameRef.current) / 1000)
        : 0.016;
      lastFrameRef.current = time;

      // ---- um lance novo do motor entra na posse em andamento ----
      const flow = flowRef.current;
      const last = lastChance(current);
      if (last && last.id !== lastEventRef.current) {
        lastEventRef.current = last.id;
        if (last.side !== "neutral") {
          const outcome =
            last.kind === "gol"
              ? "gol"
              : last.kind === "defesa"
                ? "defesa"
                : Math.random() < 0.6
                  ? "desarme"
                  : "fora";
          // o mandante ataca para a direita: a esquerda dele é o alto do campo
          const flip = (v: number) => (last.side === "home" ? v : 1 - v);
          const channel = last.play?.channel ?? "centro";
          startAttack(flow, {
            eventId: last.id,
            side: last.side,
            outcome,
            chain: last.play?.chain ?? [],
            wing: channel === "centro" ? undefined : flip(channel === "esquerda" ? 0.12 : 0.88),
            defenderId: last.play?.defenderId,
          });
        }
      }

      // ---- posse contínua ----
      const attack = flow.attack;
      const { resolved, flight } = advanceFlow(
        flow,
        dotsRef.current,
        current,
        current.finished && !attack ? 0 : dt * pace,
      );
      ballRef.current.x = flow.x;
      ballRef.current.y = flow.y;
      if (resolved) {
        onResolve?.(resolved.eventId);
        if (resolved.goalBy) celebrateRef.current = { side: resolved.goalBy, until: time + 2800 };
      }
      const celebrating = time < celebrateRef.current.until;

      // descreve o momento para o posicionamento e os gestos
      const receiver = dotsRef.current.find(
        (d) => `${d.side}:${d.id}` === (flight ? flight.to : flow.owner),
      );
      const possession: "home" | "away" = attack?.side ?? receiver?.side ?? "home";
      const forward = possession === "home" ? flow.x : 1 - flow.x;
      const phase: Step["phase"] =
        flight?.shot || (attack && forward > 0.7)
          ? "climax"
          : attack
            ? "progression"
            : forward < 0.45
              ? "buildup"
              : "transition";
      const moment: Step | undefined = receiver && {
        kind: flight ? (flight.shot ? "shot" : "pass") : "carry",
        tx: flight
          ? flight.tx
          : clamp(receiver.x + (possession === "home" ? 0.05 : -0.05), 0.04, 0.96),
        ty: flight ? flight.ty : receiver.y,
        speed: 0,
        dwell: 0,
        phase,
        side: receiver.side,
        actor: receiver.id,
      };
      const running = attack ?? (flight?.shot ? playRef.current : null);
      playRef.current = moment
        ? {
            eventId: flight ? `passe-${flight.n}` : "posse",
            side: possession,
            outcome: running?.outcome ?? "fora",
            defenderId: running?.defenderId,
            steps: [moment],
            idx: 0,
            arrivedAt: null,
            celebrateUntil: 0,
          }
        : null;
      const play = playRef.current;

      const ball = ballRef.current;
      // quão avançada está a bola no ataque do time com a posse (0..1)
      const advance = possession === "home" ? ball.x : 1 - ball.x;

      // ---- alvos dos jogadores ----
      const chaser: Record<"home" | "away", Dot | null> = { home: null, away: null };
      for (const side of ["home", "away"] as const) {
        let best: Dot | null = null;
        let bestD = Infinity;
        for (const d of dotsRef.current) {
          if (d.side !== side || d.group === "GK") continue;
          const dd = Math.hypot(d.bx - ball.x, d.by - ball.y);
          if (dd < bestD) {
            bestD = dd;
            best = d;
          }
        }
        chaser[side] = best;
      }

      // ---- bola parada: o cobrador escolhido nas instruções vai até a bola ----
      let takerId: string | null = null;
      if (last && last.kind === "falta" && last.side !== "neutral") {
        const roles = (last.side === "home" ? current.home : current.away).instructions?.roles;
        if (roles)
          takerId =
            (ball.y < 0.5 ? roles.freeKickLeft : roles.freeKickRight) ?? roles.penalty ?? null;
      }

      for (const d of dotsRef.current) {
        const dir = d.side === "home" ? 1 : -1;
        const shape = pitchShape((d.side === "home" ? current.home : current.away).instructions);
        let tx = d.bx;
        let ty = d.by;
        const attacking = d.side === possession;

        const b = d.behavior;

        // amplidão do campo: abre ou fecha as faixas laterais
        ty = clamp(0.5 + (ty - 0.5) * shape.spread, 0.06, 0.94);
        // altura da linha defensiva
        if (d.group === "DEF") tx += dir * shape.lineShift;

        if (d.group === "GK") {
          const underPressure = !attacking && advance > 0.6;
          ty = underPressure ? lerp(0.5, ball.y, 0.55) : 0.5;
          if (phase === "climax" && underPressure) tx += dir * 0.015;
          // Guardião-Líbero: adianta até a meia-lua com a posse do time
          if (b.sweeper || shape.sweeperKeeper) {
            if (attacking) tx = ax(d.side, lerp(0.08, 0.22, clamp(advance, 0, 1)));
            else if (advance > 0.5) tx = ax(d.side, 0.1);
          }
        } else if (attacking) {
          const groupWeight = d.group === "ATK" ? 1.25 : d.group === "MID" ? 1 : 0.65;
          const push = (advance - 0.5) * 0.34 * groupWeight;
          tx += dir * push;
          if (phase === "buildup" && d.group === "MID") tx -= dir * 0.06;
          if (phase === "progression" && d.group === "ATK") ty = lerp(ty, 0.5, 0.3);
          if (phase === "climax" && d.group === "ATK") {
            tx = ax(d.side, clamp(advance + 0.06, 0, 0.95));
            ty = lerp(ty, ball.y, 0.5);
          }
          // Lateral Atacante: sobe até a linha de fundo na fase ofensiva
          if (b.overlap && advance > 0.55) {
            tx = ax(d.side, clamp(advance + 0.1, 0, 0.94));
            ty = d.by < 0.5 ? 0.08 : 0.92;
          }
          // Extremo: corre rente à linha lateral antes de cruzar
          if (b.hugTouchline) ty = lerp(ty, d.by < 0.5 ? 0.1 : 0.9, 0.7);
          // Médio Combativo: fica plantado à frente da própria zaga
          if (b.anchor) {
            tx = ax(d.side, clamp(0.3 + advance * 0.1, 0.2, 0.45));
            ty = lerp(d.by, 0.5, 0.5);
          }
          // Finalizador: sempre dentro da área adversária
          if (b.poacher) {
            tx = ax(d.side, clamp(0.72 + advance * 0.2, 0.7, 0.95));
            ty = lerp(ty, ball.y, 0.35);
          }
          if (b.roam) {
            tx = lerp(tx, ball.x, 0.25);
            ty = lerp(ty, ball.y, 0.3);
          }
          if (celebrating) {
            tx = ax(d.side, 0.92);
            ty = 0.14;
          }
          if (d === chaser[d.side]) {
            tx = lerp(tx, ball.x - dir * 0.02, 0.7);
            ty = lerp(ty, ball.y, 0.7);
          }
        } else {
          // bloco defensivo compacto perto da própria área
          const drop = (advance - 0.5) * 0.3;
          tx -= dir * drop;
          const compact = clamp((advance - 0.5) * 1.4, 0, 0.55);
          ty = lerp(ty, ball.y, compact);
          if (b.anchor) {
            tx = ax(d.side, clamp(0.28 - (advance - 0.5) * 0.1, 0.18, 0.36));
            ty = lerp(d.by, ball.y, 0.4);
          }
          // Finalizador não volta para marcar
          if (b.poacher) tx = ax(d.side, clamp(0.6, 0, 1));
          if (d === chaser[d.side]) {
            tx = lerp(tx, ball.x + dir * 0.02, 0.55);
            ty = lerp(ty, ball.y, 0.6);
          }
        }

        if (takerId && d.id === takerId) {
          tx = ball.x;
          ty = ball.y;
        }

        tx += Math.sin(time / 900 + d.seed) * 0.005;
        ty += Math.cos(time / 780 + d.seed) * 0.007;
        // o lance do motor manda: quem recebe corre para o ponto, o zagueiro escolhido fecha
        const step = play?.steps[play.idx];
        const isActor = !!step && d.id === step.actor && d.side === step.side;
        if (isActor) {
          tx = step.kind === "shot" ? d.x : step.tx;
          ty = step.kind === "shot" ? d.y : step.ty;
        }
        const marking =
          !!play && d.id === play.defenderId && d.side !== play.side && phase !== "buildup";
        if (marking) {
          tx = ball.x + dir * -0.025;
          ty = ball.y;
        }
        tx = clamp(tx, 0.03, 0.97);
        ty = clamp(ty, 0.05, 0.95);
        // corrida com aceleração e velocidade máxima; o cansaço pesa
        const player = (d.side === "home" ? current.home : current.away).starters.find(
          (p) => p.id === d.id,
        );
        const top =
          (isActor ? 0.34 : marking ? 0.26 : 0.17) *
          (0.55 + 0.45 * ((player?.stamina ?? 100) / 100));
        const gap = Math.hypot(tx - d.x, ty - d.y);
        const want = gap > 0.004 ? Math.min(top, gap * 2.5) / gap : 0;
        const grip = Math.min(1, dt * pace * (isActor ? 6 : 3.5));
        d.vx = lerp(d.vx ?? 0, (tx - d.x) * want, grip);
        d.vy = lerp(d.vy ?? 0, (ty - d.y) * want, grip);
        d.x += d.vx * dt * pace;
        d.y += d.vy * dt * pace;
      }

      // ---- desenho dos dots ----
      const r = Math.max(7, w * 0.014);
      const showRoles = w >= 600;
      if (three) {
        // altura da bola: arco em passes e chutes
        const step = playRef.current?.steps[playRef.current.idx];
        const left = step ? Math.hypot(step.tx - ball.x, step.ty - ball.y) : 0;
        const key = step ? `${playRef.current!.eventId}:${playRef.current!.idx}` : "";
        if (flightRef.current.key !== key) flightRef.current = { key, total: left };
        const done = flightRef.current.total ? clamp(1 - left / flightRef.current.total, 0, 1) : 0;
        const holder = dotsRef.current.reduce<Dot | null>(
          (best, d) =>
            !best ||
            Math.hypot(d.x - ball.x, d.y - ball.y) < Math.hypot(best.x - ball.x, best.y - ball.y)
              ? d
              : best,
          null,
        );
        for (const d of dotsRef.current) {
          const moved = Math.hypot(d.x - (d.px ?? d.x), d.y - (d.py ?? d.y));
          d.step = (d.step ?? d.seed) + Math.min(0.35, moved * 90);
          d.px = d.x;
          d.py = d.y;
        }
        const actors = [
          ...dotsRef.current.map((d) => ({
            v: d.y,
            draw: () =>
              drawPlayer3D(
                ctx,
                w,
                h,
                d.x,
                d.y,
                d.side === "home" ? homeColor : awayColor,
                d.number,
                d.group === "GK",
                Math.sin(d.step ?? 0),
                d === holder && Math.hypot(d.x - ball.x, d.y - ball.y) < 0.07,
              ),
          })),
          {
            v: ball.y,
            draw: () => drawBall3D(ctx, w, h, ball.x, ball.y, 0),
          },
        ];
        const stadium = stadiumRef.current;
        if (stadium)
          stadium.update(
            dotsRef.current.map((d) => {
              const shot = step?.kind === "shot" ? step : undefined;
              return {
                ...d,
                keeper: d.group === "GK",
                kick:
                  !!flowRef.current.flight &&
                  flowRef.current.flight.t < 0.25 &&
                  `${d.side}:${d.id}` === flowRef.current.flight.from,
                anim: gesture(d, {
                  step,
                  holder: d === holder,
                  ball,
                  done,
                  celebrating: time < celebrateRef.current.until ? celebrateRef.current.side : "",
                  defenderId: playRef.current?.defenderId,
                  outcome: playRef.current?.outcome,
                }),
                dive:
                  shot && d.group === "GK" && d.side !== shot.side
                    ? Math.sign(shot.ty - d.y) * done
                    : 0,
              };
            }),
            {
              x: ball.x,
              y: ball.y, // passe curto é rasteiro; bola longa e chute sobem
              z: flowRef.current.flight
                ? Math.sin(flowRef.current.flight.t * Math.PI) * flowRef.current.flight.lift
                : 0,
            },
            { home: homeColor, away: awayColor },
          );
        else if (!loadingRef.current)
          actors.sort((p, q) => p.v - q.v).forEach((actor) => actor.draw());
      } else {
        for (const d of dotsRef.current) {
          const px = d.x * w;
          const py = d.y * h;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fillStyle = d.side === "home" ? homeColor : awayColor;
          ctx.fill();
          ctx.lineWidth = Math.max(1.5, r * 0.22);
          ctx.strokeStyle = d.group === "GK" ? "#fde047" : "rgba(0,0,0,0.45)";
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.font = `600 ${Math.round(r * 1.05)}px ui-sans-serif, system-ui`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(d.number), px, py + 0.5);

          ctx.font = `600 ${Math.round(r * 0.72)}px ui-sans-serif, system-ui`;
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.textBaseline = "top";
          if (showRoles) ctx.fillText(d.roleAbbr, px, py + r * 1.15);
          ctx.textBaseline = "middle";
        }

        // bola
        const bx = clamp(ball.x, 0.01, 0.99) * w;
        const by = clamp(ball.y, 0.02, 0.98) * h;
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(3.5, r * 0.42), 0, Math.PI * 2);
        ctx.fillStyle = "#fefce8";
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.5)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.restore();

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [homeColor, awayColor]);

  const activePhase = flowRef.current.attack
    ? "Chance de gol em desenvolvimento"
    : "Jogo em construção no meio-campo";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-end gap-1">
        {three && webgl ? (
          <>
            {(
              [
                ["diagonal", "Diagonal"],
                ["lateral", "Lateral"],
                ["gol", "Atrás do gol"],
                ["tatica", "Tática"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={camera === value}
                onClick={() => setCamera(value)}
                className={`rounded-md border border-border px-2 py-1 text-xs ${camera === value ? "bg-accent font-semibold" : "text-muted-foreground"}`}
              >
                {label}
              </button>
            ))}
            {(
              [
                ["−", -0.2],
                ["+", 0.2],
              ] as const
            ).map(([label, step]) => (
              <button
                key={label}
                type="button"
                aria-label={step > 0 ? "Aproximar" : "Afastar"}
                onClick={() => setZoom((z) => Math.min(1.8, Math.max(0.6, z + step)))}
                className="mr-1 rounded-md border border-border px-3 py-1 text-xs"
              >
                {label}
              </button>
            ))}
          </>
        ) : null}
        {[true, false].map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={three === value}
            onClick={() => setThree(value)}
            className={`rounded-md border border-border px-3 py-1 text-xs ${three === value ? "bg-accent font-semibold" : "text-muted-foreground"}`}
          >
            {value ? "3D" : "2D"}
          </button>
        ))}
      </div>
      <div className="relative">
        {three && webgl === null ? (
          <p className="absolute inset-0 z-10 grid place-items-center text-sm text-muted-foreground">
            Preparando o estádio…
          </p>
        ) : null}
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Campo com a simulação 2D da partida"
          className="-mx-4 block w-[calc(100%+2rem)] max-w-none border-y border-border md:mx-auto md:w-full md:max-w-[max(600px,calc((100dvh_-_14rem)*16/9))] md:rounded-xl md:border-x"
        />
        <canvas
          ref={glRef}
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 -left-4 h-full w-[calc(100%+2rem)] md:left-1/2 md:w-full md:max-w-[max(600px,calc((100dvh_-_14rem)*16/9))] md:-translate-x-1/2 md:rounded-xl ${three && webgl ? "" : "hidden"}`}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex flex-wrap items-center gap-3">
          <LegendDot color={homeColor} label={sim.home.name} />
          <LegendDot color={awayColor} label={sim.away.name} />
          <LegendDot color="#fde047" label="Goleiros" ring />
        </span>
        <span className="tabular-nums">
          Posse {sim.possession.home}% · {sim.possession.away}% · Finalizações {sim.shots.home}-
          {sim.shots.away}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{activePhase}</p>
    </div>
  );
}

/** Escolhe o gesto de cada atleta a partir do lance em cena (apenas visual). */
function gesture(
  d: Dot,
  s: {
    step: Step | undefined;
    holder: boolean;
    ball: { x: number; y: number };
    done: number;
    celebrating: string;
    defenderId: string | undefined;
    outcome: Play["outcome"] | undefined;
  },
): Anim | undefined {
  if (s.celebrating) return d.side === s.celebrating && d.group !== "GK" ? "comemora" : undefined;
  const { step } = s;
  if (!step) return undefined;
  const close = Math.hypot(d.x - s.ball.x, d.y - s.ball.y) < 0.045;
  if (
    step.kind === "shot" &&
    d.group === "GK" &&
    d.side !== step.side &&
    s.outcome === "defesa" &&
    close
  )
    return "defesa";
  // cruzamento chegando em quem finaliza
  if (
    step.kind === "pass" &&
    d.id === step.actor &&
    d.side === step.side &&
    close &&
    s.done > 0.7 &&
    Math.abs(step.ty - 0.5) < 0.15 &&
    d.group === "ATK"
  )
    return "cabeceio";
  if (
    s.outcome !== "gol" &&
    step.phase === "climax" &&
    d.id === s.defenderId &&
    d.side !== step.side &&
    close
  )
    return "desarme";
  return undefined;
}

function LegendDot({ color, label, ring }: { color: string; label: string; ring?: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className="size-2.5 rounded-full"
        style={ring ? { border: `2px solid ${color}` } : { background: color }}
      />
      {label}
    </span>
  );
}
