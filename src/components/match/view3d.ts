// Câmera de transmissão: projeta o campo (u = comprimento, v = largura, 0..1) em perspectiva.
const FAR = 0.66;

export function project(w: number, h: number, u: number, v: number, z = 0) {
  const k = 1 - (1 - FAR) * v;
  const s = FAR / k;
  const top = h * 0.14;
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
) {
  const p = project(w, h, u, v);
  const r = Math.max(6, w * 0.014) * p.s;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // pernas, camisa e cabeça
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = r * 0.35;
  ctx.beginPath();
  ctx.moveTo(p.x - r * 0.35, p.y);
  ctx.lineTo(p.x - r * 0.2, p.y - r);
  ctx.moveTo(p.x + r * 0.35, p.y);
  ctx.lineTo(p.x + r * 0.2, p.y - r);
  ctx.stroke();
  ctx.fillStyle = keeper ? "#eab308" : color;
  ctx.beginPath();
  ctx.roundRect(p.x - r * 0.75, p.y - r * 2.5, r * 1.5, r * 1.6, r * 0.45);
  ctx.fill();
  ctx.fillStyle = "#d6a57c";
  ctx.beginPath();
  ctx.arc(p.x, p.y - r * 2.95, r * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${Math.round(r)}px ui-sans-serif, system-ui`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(number), p.x, p.y - r * 1.7);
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
