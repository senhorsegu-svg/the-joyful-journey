import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

/**
 * Simulador tático 2D focado em jogadas de linha de fundo e cruzamentos.
 *
 * Arquitetura: o loop TÁTICO (lógica/posicionamento) roda em ticks fixos
 * (TICK_MS) e o loop VISUAL roda a 60 FPS interpolando (lerp) entre o estado
 * anterior e o atual — assim a lógica fica estável e o desenho fica suave.
 */

// ---------------- domínio ----------------

const PITCH_W = 105; // metros
const PITCH_H = 68;
const TICK_MS = 120;

export type TacticId = "cruzamento-esquerda" | "cruzamento-direita" | "inversao";

export const TACTICS: { id: TacticId; label: string; hint: string }[] = [
  { id: "cruzamento-esquerda", label: "Cruzamento Flanco Esquerdo", hint: "Ponta esquerda conduz até a linha de fundo" },
  { id: "cruzamento-direita", label: "Cruzamento Flanco Direito", hint: "Ponta direita conduz até a linha de fundo" },
  { id: "inversao", label: "Inversão de Jogo", hint: "Bola cruza o campo antes do cruzamento" },
];

type Role = "portador" | "primeiro-pau" | "segundo-pau" | "rebote" | "apoio" | "zagueiro" | "goleiro";

interface Ent {
  id: string;
  role: Role;
  team: "home" | "away";
  x: number;
  y: number;
  px: number; // posição no tick anterior (para lerp)
  py: number;
  rot: number;
  prot: number;
  tx: number; // alvo tático
  ty: number;
  speed: number; // m/tick
}

type Phase = "buildup" | "inversao" | "drive" | "cross" | "finish" | "reset";

interface Ball {
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  flight: null | { from: [number, number]; ctrl: [number, number]; to: [number, number]; peak: number; t: number; step: number };
}

interface Sim {
  phase: Phase;
  tactic: TacticId;
  ticks: number;
  ents: Ent[];
  ball: Ball;
  carrierId: string;
  log: string;
  goals: number;
}

const flankY = (tactic: TacticId) => (tactic === "cruzamento-direita" ? PITCH_H - 8 : 8);

function makeSim(tactic: TacticId, goals = 0): Sim {
  const fy = flankY(tactic);
  const startY = tactic === "inversao" ? PITCH_H - fy : fy;
  const ents: Ent[] = [
    { id: "w", role: "portador", team: "home", x: 62, y: startY, px: 62, py: startY, rot: 0, prot: 0, tx: 62, ty: startY, speed: 1.5 },
    { id: "a1", role: "primeiro-pau", team: "home", x: 74, y: 26, px: 74, py: 26, rot: 0, prot: 0, tx: 74, ty: 26, speed: 1.4 },
    { id: "a2", role: "segundo-pau", team: "home", x: 70, y: 42, px: 70, py: 42, rot: 0, prot: 0, tx: 70, ty: 42, speed: 1.35 },
    { id: "a3", role: "rebote", team: "home", x: 62, y: 34, px: 62, py: 34, rot: 0, prot: 0, tx: 62, ty: 34, speed: 1.25 },
    { id: "s1", role: "apoio", team: "home", x: 55, y: PITCH_H - fy, px: 55, py: PITCH_H - fy, rot: 0, prot: 0, tx: 55, ty: PITCH_H - fy, speed: 1.3 },
    { id: "gk", role: "goleiro", team: "away", x: 102, y: 34, px: 102, py: 34, rot: Math.PI, prot: Math.PI, tx: 102, ty: 34, speed: 0.9 },
  ];
  for (let i = 0; i < 4; i += 1) {
    const y = 16 + i * 12;
    ents.push({
      id: `d${i}`,
      role: "zagueiro",
      team: "away",
      x: 90,
      y,
      px: 90,
      py: y,
      rot: Math.PI,
      prot: Math.PI,
      tx: 90,
      ty: y,
      speed: 1.15,
    });
  }
  const w = ents[0]!;
  return {
    phase: "buildup",
    tactic,
    ticks: 0,
    ents,
    ball: { x: w.x, y: w.y, z: 0, px: w.x, py: w.y, pz: 0, flight: null },
    carrierId: "w",
    log: "Construção pelo corredor.",
    goals,
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function stepToward(e: Ent) {
  const dx = e.tx - e.x;
  const dy = e.ty - e.y;
  const d = Math.hypot(dx, dy);
  e.px = e.x;
  e.py = e.y;
  e.prot = e.rot;
  if (d > 0.05) {
    const k = Math.min(1, e.speed / d);
    e.x += dx * k;
    e.y += dy * k;
    e.rot = Math.atan2(dy, dx);
  }
}

/** Um tick do loop tático. */
function tick(sim: Sim): Sim {
  const s: Sim = { ...sim, ents: sim.ents.map((e) => ({ ...e })), ball: { ...sim.ball }, ticks: sim.ticks + 1 };
  const fy = flankY(s.tactic);
  const carrier = s.ents.find((e) => e.id === s.carrierId)!;
  const near = s.ents.find((e) => e.role === "primeiro-pau")!;
  const far = s.ents.find((e) => e.role === "segundo-pau")!;
  const reb = s.ents.find((e) => e.role === "rebote")!;
  const sup = s.ents.find((e) => e.role === "apoio")!;
  const gk = s.ents.find((e) => e.role === "goleiro")!;
  const nearPost = fy < PITCH_H / 2 ? 26 : PITCH_H - 26;
  const farPost = fy < PITCH_H / 2 ? 42 : PITCH_H - 42;

  // ---- alvos por fase ----
  if (s.phase === "buildup") {
    carrier.tx = 72;
    carrier.ty = carrier.y;
    sup.tx = 66;
    sup.ty = fy;
    if (carrier.x > 70) {
      if (s.tactic === "inversao") {
        s.phase = "inversao";
        s.log = "Inversão de jogo: bola trocada de corredor.";
        s.ball.flight = {
          from: [carrier.x, carrier.y],
          ctrl: [(carrier.x + sup.x) / 2 + 4, (carrier.y + sup.y) / 2],
          to: [sup.x, sup.y],
          peak: 4.5,
          t: 0,
          step: 0.16,
        };
      } else {
        s.phase = "drive";
        s.log = "Portador conduz para a linha de fundo.";
      }
    }
  } else if (s.phase === "inversao") {
    sup.tx = 78;
    sup.ty = fy;
    if (!s.ball.flight) {
      s.carrierId = sup.id;
      s.phase = "drive";
      s.log = "Novo portador ataca o flanco.";
    }
  } else if (s.phase === "drive") {
    // condução para o ponto de cruzamento (terço final lateral)
    carrier.tx = 99;
    carrier.ty = fy < PITCH_H / 2 ? 5 : PITCH_H - 5;
    near.tx = 96;
    near.ty = nearPost;
    far.tx = 99;
    far.ty = farPost;
    reb.tx = 86;
    reb.ty = 34;
    if (carrier.x > 96) {
      const targets: [number, number][] = [
        [97, nearPost],
        [99, farPost],
        [88, 34],
      ];
      const pick = targets[Math.floor(Math.random() * targets.length)]!;
      s.phase = "cross";
      s.log = "Cruzamento na área!";
      s.ball.flight = {
        from: [carrier.x, carrier.y],
        ctrl: [(carrier.x + pick[0]) / 2, (carrier.y + pick[1]) / 2],
        to: pick,
        peak: 9,
        t: 0,
        step: 0.09,
      };
    }
  } else if (s.phase === "cross") {
    near.tx = 97;
    near.ty = nearPost;
    far.tx = 99;
    far.ty = farPost;
    reb.tx = 88;
    reb.ty = 34;
    gk.tx = 101;
    gk.ty = lerp(gk.y, s.ball.flight ? s.ball.flight.to[1] : s.ball.y, 0.4);
    if (!s.ball.flight) {
      const finisher = [near, far, reb].sort(
        (a, b) => Math.hypot(a.x - s.ball.x, a.y - s.ball.y) - Math.hypot(b.x - s.ball.x, b.y - s.ball.y),
      )[0]!;
      const scored = Math.hypot(finisher.x - s.ball.x, finisher.y - s.ball.y) < 5 && Math.random() < 0.55;
      s.phase = "finish";
      s.log = scored ? "GOL! Cabeçada certeira." : "Finalização travada pela defesa.";
      if (scored) s.goals += 1;
      s.ball.flight = {
        from: [s.ball.x, s.ball.y],
        ctrl: [(s.ball.x + 104) / 2, (s.ball.y + 34) / 2],
        to: scored ? [105, 34] : [98, gk.y],
        peak: scored ? 2.5 : 1.2,
        t: 0,
        step: 0.22,
      };
    }
  } else if (s.phase === "finish") {
    if (!s.ball.flight) s.phase = "reset";
  } else if (s.phase === "reset") {
    return makeSim(s.tactic, s.goals);
  }

  // ---- defesa reage à bola ----
  for (const d of s.ents.filter((e) => e.role === "zagueiro")) {
    const idx = Number(d.id.slice(1));
    d.tx = 88 + idx * 1.5 + (s.phase === "cross" ? 6 : 0);
    d.ty = lerp(16 + idx * 12, s.ball.y, 0.35);
  }
  if (s.phase !== "cross") {
    gk.tx = 102;
    gk.ty = lerp(34, s.ball.y, 0.25);
  }

  // ---- movimento ----
  for (const e of s.ents) stepToward(e);

  // ---- bola: voo em Bézier quadrática ou colada no portador ----
  s.ball.px = s.ball.x;
  s.ball.py = s.ball.y;
  s.ball.pz = s.ball.z;
  const f = s.ball.flight;
  if (f) {
    const t = Math.min(1, f.t + f.step);
    const u = 1 - t;
    s.ball.x = u * u * f.from[0] + 2 * u * t * f.ctrl[0] + t * t * f.to[0];
    s.ball.y = u * u * f.from[1] + 2 * u * t * f.ctrl[1] + t * t * f.to[1];
    s.ball.z = 4 * f.peak * t * (1 - t);
    s.ball.flight = t >= 1 ? null : { ...f, t };
    if (t >= 1) s.ball.z = 0;
  } else {
    const c = s.ents.find((e) => e.id === s.carrierId)!;
    const ahead = 1.6;
    s.ball.x = c.x + Math.cos(c.rot) * ahead;
    s.ball.y = c.y + Math.sin(c.rot) * ahead;
    s.ball.z = 0;
  }

  return s;
}

// ---------------- render ----------------

const COLORS: Record<Role, string> = {
  portador: "#facc15",
  "primeiro-pau": "#38bdf8",
  "segundo-pau": "#38bdf8",
  rebote: "#38bdf8",
  apoio: "#38bdf8",
  zagueiro: "#ef4444",
  goleiro: "#f97316",
};

function drawPitch(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#0f4d2a";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 2;
  const pad = 0;
  ctx.strokeRect(pad + 2, pad + 2, w - 4, h - 4);
  ctx.beginPath();
  ctx.moveTo(w / 2, 2);
  ctx.lineTo(w / 2, h - 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, h * 0.13, 0, Math.PI * 2);
  ctx.stroke();
  const areaH = h * 0.6;
  const areaW = w * 0.157;
  ctx.strokeRect(w - areaW - 2, (h - areaH) / 2, areaW, areaH);
  ctx.strokeRect(2, (h - areaH) / 2, areaW, areaH);
  const smallH = h * 0.28;
  const smallW = w * 0.055;
  ctx.strokeRect(w - smallW - 2, (h - smallH) / 2, smallW, smallH);
  ctx.strokeRect(2, (h - smallH) / 2, smallW, smallH);
}

// ---------------- componente ----------------

export function CrossSimulator2D() {
  const [tactic, setTactic] = useState<TacticId>("cruzamento-esquerda");
  const [running, setRunning] = useState(true);
  const [hud, setHud] = useState({ log: "Construção pelo corredor.", phase: "buildup" as Phase, goals: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<Sim>(makeSim("cruzamento-esquerda"));
  const lastTick = useRef<number>(performance.now());
  const runningRef = useRef(running);
  runningRef.current = running;

  const reset = useCallback((next: TacticId) => {
    simRef.current = makeSim(next);
    lastTick.current = performance.now();
    setHud({ log: simRef.current.log, phase: simRef.current.phase, goals: 0 });
  }, []);

  // loop tático (ticks fixos) + loop visual (60 FPS com interpolação)
  useEffect(() => {
    let raf = 0;
    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      const canvas = canvasRef.current;
      if (!canvas) return;

      if (runningRef.current) {
        while (now - lastTick.current >= TICK_MS) {
          lastTick.current += TICK_MS;
          simRef.current = tick(simRef.current);
          const s = simRef.current;
          setHud((prev) =>
            prev.log === s.log && prev.phase === s.phase && prev.goals === s.goals
              ? prev
              : { log: s.log, phase: s.phase, goals: s.goals },
          );
        }
      } else {
        lastTick.current = now;
      }

      const alpha = runningRef.current ? Math.min(1, (now - lastTick.current) / TICK_MS) : 1;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth;
      const cssH = Math.round((cssW * PITCH_H) / PITCH_W);
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
        canvas.style.height = `${cssH}px`;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPitch(ctx, cssW, cssH);

      const sx = cssW / PITCH_W;
      const sy = cssH / PITCH_H;
      const s = simRef.current;

      // jogadores: círculo + ponteiro de orientação
      for (const e of s.ents) {
        const x = lerp(e.px, e.x, alpha) * sx;
        const y = lerp(e.py, e.y, alpha) * sy;
        const rot = lerp(e.prot, e.rot, alpha);
        const r = Math.max(5, cssW * 0.011);
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath();
        ctx.ellipse(x + 2, y + 3, r, r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COLORS[e.role];
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(rot) * r * 1.9, y + Math.sin(rot) * r * 1.9);
        ctx.stroke();
      }

      // bola: sombra no solo encolhe conforme z sobe (profundidade)
      const bx = lerp(s.ball.px, s.ball.x, alpha) * sx;
      const by = lerp(s.ball.py, s.ball.y, alpha) * sy;
      const bz = lerp(s.ball.pz, s.ball.z, alpha);
      const br = Math.max(3.5, cssW * 0.006);
      const shadow = Math.max(1.2, br * (1 - Math.min(0.7, bz / 14)));
      ctx.fillStyle = `rgba(0,0,0,${0.4 - Math.min(0.25, bz / 60)})`;
      ctx.beginPath();
      ctx.ellipse(bx, by, shadow, shadow * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      const liftY = by - bz * sy * 0.55;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(bx, liftY, br + Math.min(2, bz / 6), 0, Math.PI * 2);
      ctx.fill();
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  const current = useMemo(() => TACTICS.find((t) => t.id === tactic)!, [tactic]);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base">Simulador tático 2D — linha de fundo e cruzamentos</CardTitle>
          <p className="text-xs text-muted-foreground">{current.hint}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">Gols: {hud.goals}</Badge>
          <Badge variant="outline" className="capitalize">
            {hud.phase}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {TACTICS.map((t) => (
            <Button
              key={t.id}
              size="sm"
              variant={t.id === tactic ? "default" : "outline"}
              onClick={() => {
                setTactic(t.id);
                reset(t.id);
              }}
            >
              {t.label}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setRunning((r) => !r)}>
            {running ? "Pausar" : "Jogar"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => reset(tactic)}>
            Reiniciar
          </Button>
        </div>
        <canvas ref={canvasRef} className="w-full rounded-lg border border-border" />
        <p className="text-sm text-muted-foreground">{hud.log}</p>
      </CardContent>
    </Card>
  );
}
