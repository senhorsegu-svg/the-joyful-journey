import { useEffect, useMemo, useRef } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MatchPlayer, MatchSim, MatchTeam } from "@/utils/matchEngine";

interface Dot {
  id: string;
  label: string;
  number: number;
  group: MatchPlayer["group"];
  side: "home" | "away";
  /** posição base (0..1 no comprimento, 0..1 na largura) na perspectiva do próprio time */
  bx: number;
  by: number;
  x: number;
  y: number;
  seed: number;
}

const GROUP_LANE: Record<MatchPlayer["group"], number> = {
  GK: 0.05,
  DEF: 0.24,
  MID: 0.45,
  ATK: 0.68,
};

const ROLE_LABEL: Record<MatchPlayer["group"], string> = {
  GK: "G",
  DEF: "Z",
  MID: "M",
  ATK: "A",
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
      dots.push({
        id: p.id,
        label: ROLE_LABEL[group],
        number: number++,
        group,
        side,
        bx,
        by: spread,
        x: bx,
        y: spread,
        seed: Math.random() * Math.PI * 2,
      });
    });
  }
  return dots;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function drawPitch(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#186b3a";
  ctx.fillRect(0, 0, w, h);
  // listras
  ctx.fillStyle = "rgba(255,255,255,0.045)";
  const stripes = 10;
  for (let i = 0; i < stripes; i += 2) ctx.fillRect((w / stripes) * i, 0, w / stripes, h);

  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = Math.max(1, w * 0.0022);
  const pad = w * 0.03;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  // meio campo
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

  // áreas + pequenas áreas + gols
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
    // marca do pênalti
    ctx.beginPath();
    ctx.arc(left ? pad + boxW * 0.72 : w - pad - boxW * 0.72, h / 2, w * 0.004, 0, Math.PI * 2);
    ctx.fill();
    // gol
    ctx.beginPath();
    ctx.rect(left ? pad - w * 0.014 : w - pad, (h - goalH) / 2, w * 0.014, goalH);
    ctx.stroke();
  }

  // arcos de canto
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
}: {
  sim: MatchSim;
  homeColor?: string;
  awayColor?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef(sim);
  simRef.current = sim;

  const starterKey = useMemo(
    () => [...sim.home.starters, ...sim.away.starters].map((p) => p.id).join("|"),
    [sim.home.starters, sim.away.starters],
  );

  const dotsRef = useRef<Dot[]>([]);
  useEffect(() => {
    dotsRef.current = [...buildDots(sim.home, "home"), ...buildDots(sim.away, "away")];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [starterKey]);

  const ballRef = useRef({ x: 0.5, y: 0.5 });
  const eventRef = useRef({ id: "", at: 0 });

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
      const w = Math.max(320, rect.width);
      const h = w * (9 / 16);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.height = `${h}px`;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPitch(ctx, w, h);

      const last = current.events[current.events.length - 1];
      if (last && last.id !== eventRef.current.id) eventRef.current = { id: last.id, at: time };
      const sinceEvent = time - eventRef.current.at;
      const goalCelebration = last?.kind === "gol" && sinceEvent < 2200;
      const shooting = (last?.kind === "gol" || last?.kind === "defesa") && sinceEvent < 1200;
      const attackingSide: "home" | "away" | null =
        current.ballZone === "away-third" ? "home" : current.ballZone === "home-third" ? "away" : null;

      // --- alvos dos jogadores ---
      for (const d of dotsRef.current) {
        const dir = d.side === "home" ? 1 : -1;
        let tx = d.bx;
        let ty = d.by;
        if (d.group !== "GK") {
          const attacking = attackingSide === d.side;
          const defending = attackingSide !== null && attackingSide !== d.side;
          const push = attacking ? 0.16 : defending ? -0.1 : 0;
          const groupWeight = d.group === "ATK" ? 1.3 : d.group === "MID" ? 1 : 0.7;
          tx += dir * push * groupWeight;
          if (attacking && d.group === "ATK") ty = lerp(ty, 0.5, 0.35);
          if (attacking && d.group === "MID") ty = lerp(ty, d.by < 0.5 ? 0.1 : 0.9, 0.25);
          if (goalCelebration && attacking) {
            tx = d.side === "home" ? 0.9 : 0.1;
            ty = 0.12;
          }
        } else {
          const underPressure = attackingSide !== null && attackingSide !== d.side;
          ty = underPressure ? lerp(0.5, ballRef.current.y, 0.6) : 0.5;
          if (shooting && underPressure) tx += dir * 0.02;
        }
        // micro movimentação orgânica
        tx += Math.sin(time / 900 + d.seed) * 0.006;
        ty += Math.cos(time / 780 + d.seed) * 0.008;
        tx = Math.min(0.97, Math.max(0.03, tx));
        ty = Math.min(0.95, Math.max(0.05, ty));
        const ease = current.finished ? 0.03 : 0.07;
        d.x = lerp(d.x, tx, ease);
        d.y = lerp(d.y, ty, ease);
      }

      // --- alvo da bola ---
      let btx = 0.5;
      let bty = 0.5;
      if (shooting) {
        btx = attackingSide === "home" ? 0.97 : 0.03;
        bty = 0.5 + Math.sin(eventRef.current.at) * 0.06;
      } else if (attackingSide) {
        const carrier = dotsRef.current
          .filter((d) => d.side === attackingSide && d.group !== "GK")
          .sort((a, b) => (attackingSide === "home" ? b.x - a.x : a.x - b.x))[0];
        btx = carrier ? carrier.x + (attackingSide === "home" ? 0.02 : -0.02) : 0.5;
        bty = carrier ? carrier.y : 0.5;
      } else {
        bty = 0.5 + Math.sin(time / 600) * 0.08;
        btx = 0.5 + Math.cos(time / 700) * 0.06;
      }
      const ballEase = shooting ? 0.3 : 0.12;
      ballRef.current.x = lerp(ballRef.current.x, btx, ballEase);
      ballRef.current.y = lerp(ballRef.current.y, bty, ballEase);

      // --- desenho dos dots ---
      const r = Math.max(7, w * 0.014);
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
      }

      // bola
      const bx = ballRef.current.x * w;
      const by = ballRef.current.y * h;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(3.5, r * 0.42), 0, Math.PI * 2);
      ctx.fillStyle = "#fefce8";
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.5)";
      ctx.lineWidth = 1;
      ctx.stroke();

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [homeColor, awayColor]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Simulação 2D</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <canvas ref={canvasRef} className="w-full rounded-lg border border-border" />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-3">
            <LegendDot color={homeColor} label={sim.home.name} />
            <LegendDot color={awayColor} label={sim.away.name} />
            <LegendDot color="#fde047" label="Goleiros" ring />
          </span>
          <span className="tabular-nums">
            Posse {sim.possession.home}% · {sim.possession.away}% · Finalizações {sim.shots.home}-
            {sim.shots.away}
          </span>
        </div>
      </CardContent>
    </Card>
  );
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
