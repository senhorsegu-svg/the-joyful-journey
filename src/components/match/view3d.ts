// Câmera de transmissão: projeta o campo (u = comprimento, v = largura, 0..1) em perspectiva.
const FAR = 0.66;

export function project(w: number, h: number, u: number, v: number, z = 0) {
  const k = 1 - (1 - FAR) * v;
  const s = FAR / k;
  const top = h * 0.22;
  return {
    x: w / 2 + (u - 0.5) * w * 0.94 * s,
    y: top + (h * 0.94 - top) * ((FAR * v) / k) - z * w * s,
    s,
  };
}

type Pt = [number, number, number?];

function path(ctx: CanvasRenderingContext2D, w: number, h: number, pts: Pt[]) {
  ctx.beginPath();
  pts.forEach(([u, v, z], i) => {
    const p = project(w, h, u, v, z);
    if (i) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  });
}

const rect = (u0: number, v0: number, u1: number, v1: number): Pt[] => [
  [u0, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0],
];

export function drawPitch3D(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#0b1622";
  ctx.fillRect(0, 0, w, h);
  // arquibancada com torcida (posições fixas, para não piscar)
  const crowd = ["#94a3b8", "#e2e8f0", "#64748b", "#facc15", "#38bdf8", "#f87171"];
  for (let row = 0; row < 7; row++) {
    ctx.fillStyle = row % 2 ? "#152436" : "#1b2d42";
    const y = h * (0.015 + row * 0.024);
    ctx.fillRect(-w * 0.2, y, w * 1.4, h * 0.024);
    for (let i = 0; i < 120; i++) {
      const n = (i * 7 + row * 13) % 17;
      if (n > 12) continue;
      ctx.fillStyle = crowd[n % crowd.length]!;
      ctx.fillRect(-w * 0.2 + (i + (row % 2) * 0.5) * w * 0.0117, y + h * 0.005, w * 0.005, h * 0.012);
    }
  }
  // placas à beira do campo
  for (let i = 0; i < 8; i++) {
    path(ctx, w, h, [[i / 8, -0.04], [(i + 1) / 8, -0.04], [(i + 1) / 8, -0.04, 0.025], [i / 8, -0.04, 0.025]]);
    ctx.fillStyle = i % 2 ? "#0f766e" : "#1e3a8a";
    ctx.fill();
  }
  for (let i = 0; i < 10; i++) {
    path(ctx, w, h, rect(i / 10, 0, (i + 1) / 10, 1));
    ctx.fillStyle = i % 2 ? "#1c7a43" : "#186b3a";
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = Math.max(1, w * 0.002);
  const circle: Pt[] = Array.from({ length: 41 }, (_, i) => [
    0.5 + Math.cos((i / 20) * Math.PI) * 0.085,
    0.5 + Math.sin((i / 20) * Math.PI) * 0.135,
  ]);
  const lines: Pt[][] = [
    rect(0.02, 0.03, 0.98, 0.97),
    [[0.5, 0.03], [0.5, 0.97]],
    circle,
    rect(0.02, 0.22, 0.17, 0.78),
    rect(0.83, 0.22, 0.98, 0.78),
    rect(0.02, 0.36, 0.07, 0.64),
    rect(0.93, 0.36, 0.98, 0.64),
  ];
  // traves e rede
  for (const [front, back] of [[0.02, 0.002], [0.98, 0.998]] as const) {
    const z = 0.04;
    lines.push(
      [[front, 0.41], [front, 0.41, z], [front, 0.59, z], [front, 0.59]],
      [[front, 0.41, z], [back, 0.41], [back, 0.59], [front, 0.59, z]],
      [[back, 0.5], [front, 0.5, z]],
    );
  }
  // malha das redes
  for (const [front, back] of [[0.02, 0.002], [0.98, 0.998]] as const) {
    for (let i = 1; i < 6; i++) {
      const v = 0.41 + i * 0.03;
      lines.push([[front, v, 0.04], [back, v], [back, v, 0]]);
    }
  }
  for (const line of lines) {
    path(ctx, w, h, line);
    ctx.stroke();
  }
}

export function drawPlayer3D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  v: number,
  color: string,
  number: number,
  keeper: boolean,
  stride = 0,
  marked = false,
) {
  const p = project(w, h, u, v);
  const r = Math.max(6, w * 0.015) * p.s;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (marked) {
    // anel em quem está com a bola
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = r * 0.18;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.4, r * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const line = (x0: number, y0: number, x1: number, y1: number, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = r * width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p.x + x0 * r, p.y + y0 * r);
    ctx.lineTo(p.x + x1 * r, p.y + y1 * r);
    ctx.stroke();
  };
  const shirt = keeper ? "#eab308" : color;
  // pernas e braços alternam conforme a corrida
  for (const side of [-1, 1]) {
    const swing = stride * side;
    line(side * 0.3, -1.1, side * 0.3 + swing * 0.6, -Math.max(0, swing) * 0.4, "#e5b08a", 0.3);
    line(side * 0.3, -1.1, side * 0.3 + swing * 0.2, -0.75, "#f8fafc", 0.42);
    line(side * 0.7, -2.2, side * 1 - swing * 0.5, -1.4, shirt, 0.28);
  }
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(p.x - r * 0.75, p.y - r * 2.5, r * 1.5, r * 1.5, r * 0.4);
  ctx.fill();
  ctx.fillStyle = "#d6a57c";
  ctx.beginPath();
  ctx.arc(p.x, p.y - r * 2.95, r * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3f2a1d";
  ctx.beginPath();
  ctx.arc(p.x, p.y - r * 3.05, r * 0.46, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${Math.round(r)}px ui-sans-serif, system-ui`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(number), p.x, p.y - r * 1.75);
}

export function drawBall3D(ctx: CanvasRenderingContext2D, w: number, h: number, u: number, v: number, z: number) {
  const ground = project(w, h, u, v);
  const p = project(w, h, u, v, z);
  const r = Math.max(3, w * 0.006) * p.s;
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y, r, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fefce8";
  ctx.beginPath();
  ctx.arc(p.x, p.y - r, r, 0, Math.PI * 2);
  ctx.fill();
}
