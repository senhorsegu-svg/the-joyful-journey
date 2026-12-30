// Cena 3D da partida (Three.js). Recebe as posições calculadas em Pitch2D (0..1) e só desenha.
import * as THREE from "three";

const L = 105;
const W = 68;
const BALL = 0.18; // proporcional aos jogadores (ampliados 1,3x)
const wx = (u: number) => (u - 0.5) * L;
const wz = (v: number) => (v - 0.5) * W;

export interface Actor {
  id: string;
  number: number;
  name: string;
  side: "home" | "away";
  keeper: boolean;
  kick?: boolean;
  /** -1..1: goleiro se atirando para um dos lados */
  dive?: number;
  x: number;
  y: number;
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const mat = (color: THREE.ColorRepresentation) => new THREE.MeshLambertMaterial({ color });

function mesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  m: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

/** Gramado quadriculado com as marcações, incluindo a área ao redor. */
function pitchTexture() {
  const S = 16; // pixels por metro
  const M = 6;
  return canvasTexture((L + M * 2) * S, (W + M * 2) * S, (c) => {
    for (let i = -1; i < 17; i++)
      for (let j = -1; j < 11; j++) {
        c.fillStyle = (i + j) % 2 ? "#3f7d2a" : "#478a2f";
        c.fillRect(
          (M + i * (L / 16)) * S,
          (M + j * (W / 10)) * S,
          (L / 16) * S + 1,
          (W / 10) * S + 1,
        );
      }
    // fios de grama, sempre nas mesmas posições
    for (let n = 0; n < 90000; n++) {
      c.fillStyle = n % 2 ? "rgba(190,230,120,0.13)" : "rgba(10,40,5,0.14)";
      const rx = Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
      const ry = Math.abs(Math.sin(n * 78.233) * 24634.6345) % 1;
      c.fillRect(rx * c.canvas.width, ry * c.canvas.height, 2, 5);
    }
    c.translate(M * S, M * S);
    c.scale(S, S);
    c.strokeStyle = "#fff";
    c.lineWidth = 0.18;
    c.strokeRect(0, 0, L, W);
    c.beginPath();
    c.moveTo(L / 2, 0);
    c.lineTo(L / 2, W);
    c.moveTo(L / 2 + 9.15, W / 2);
    c.arc(L / 2, W / 2, 9.15, 0, Math.PI * 2);
    c.stroke();
    for (const [x, d] of [
      [0, 1],
      [L, -1],
    ] as const) {
      c.strokeRect(Math.min(x, x + d * 16.5), W / 2 - 20.16, 16.5, 40.32);
      c.strokeRect(Math.min(x, x + d * 5.5), W / 2 - 9.16, 5.5, 18.32);
      const a = Math.acos(5.5 / 9.15);
      const mid = d === 1 ? 0 : Math.PI;
      c.beginPath();
      c.arc(x + d * 11, W / 2, 9.15, mid - a, mid + a);
      c.stroke();
    }
  });
}

function addStadium(scene: THREE.Scene) {
  const ground = mesh(scene, new THREE.PlaneGeometry(260, 200), mat("#4b5563"), 0, -0.05);
  ground.rotation.x = -Math.PI / 2;
  const pitch = mesh(
    scene,
    new THREE.PlaneGeometry(L + 12, W + 12),
    new THREE.MeshLambertMaterial({ map: pitchTexture() }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.receiveShadow = true;

  // gols
  const white = mat("#ffffff");
  const net = new THREE.LineBasicMaterial({ color: "#e5e7eb", transparent: true, opacity: 0.45 });
  for (const d of [-1, 1]) {
    const x = (d * L) / 2;
    for (const z of [-3.66, 3.66])
      mesh(scene, new THREE.CylinderGeometry(0.12, 0.12, 2.44), white, x, 1.22, z);
    mesh(scene, new THREE.BoxGeometry(0.22, 0.22, 7.54), white, x, 2.44, 0);
    const pts: number[] = [];
    for (let z = -3.66; z <= 3.67; z += 0.61)
      pts.push(x, 2.44, z, x + d * 2, 1.8, z, x + d * 2, 1.8, z, x + d * 2, 0, z);
    for (let y = 0; y <= 1.81; y += 0.45) pts.push(x + d * 2, y, -3.66, x + d * 2, y, 3.66);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.LineSegments(geo, net));
  }

  // placas com marcas fictícias
  const brands = ["JOYFUL JOURNEY", "SERRA SPORTS", "CARIRI ENERGIA", "VALE BANCO"];
  const boards = brands.map((name, i) =>
    canvasTexture(384, 48, (c) => {
      c.fillStyle = ["#1d4ed8", "#facc15", "#b91c1c", "#0f766e"][i]!;
      c.fillRect(0, 0, 384, 48);
      c.fillStyle = i === 1 ? "#111827" : "#fff";
      c.font = "bold 30px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(name, 192, 25);
    }),
  );
  const board = (i: number, x: number, z: number, turn: number) => {
    const b = mesh(
      scene,
      new THREE.PlaneGeometry(9.6, 1.2),
      new THREE.MeshBasicMaterial({ map: boards[i % 4]! }),
      x,
      0.6,
      z,
    );
    b.rotation.y = turn;
  };
  for (let i = 0; i < 11; i++) board(i, -48 + i * 9.6, -W / 2 - 3.5, 0);
  for (let i = 0; i < 7; i++) {
    board(i + 1, L / 2 + 4.5, -29 + i * 9.6, -Math.PI / 2);
    board(i + 2, -L / 2 - 4.5, -29 + i * 9.6, Math.PI / 2);
  }

  // arquibancadas e torcida (fundo e atrás dos gols)
  const step = mat("#9ca3af");
  const seats: THREE.Vector3[] = [];
  for (let row = 0; row < 12; row++) {
    const y = 1 + row * 0.8;
    const off = 6 + row * 1.3;
    mesh(scene, new THREE.BoxGeometry(L + 14, y, 1.3), step, 0, y / 2, -W / 2 - off);
    for (let x = -L / 2 - 6; x < L / 2 + 6; x += 0.9)
      seats.push(new THREE.Vector3(x, y + 0.45, -W / 2 - off));
    for (const d of [-1, 1]) {
      const x = d * (L / 2 + off + 1);
      mesh(scene, new THREE.BoxGeometry(1.3, y, W), step, x, y / 2, 0);
      for (let z = -W / 2; z < W / 2; z += 0.9) seats.push(new THREE.Vector3(x, y + 0.45, z));
    }
  }
  const crowd = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.22, 0.3, 2, 6),
    new THREE.MeshLambertMaterial(),
    seats.length,
  );
  const colors = ["#1d4ed8", "#b91c1c", "#e2e8f0", "#374151", "#1e3a5f", "#d4a514"].map(
    (c) => new THREE.Color(c),
  );
  const m = new THREE.Matrix4();
  seats.forEach((p, i) => {
    crowd.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z));
    crowd.setColorAt(i, colors[(i * 7919) % colors.length]!);
  });
  scene.add(crowd);
  const heads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.17, 8, 6),
    mat("#b98a6a"),
    seats.length,
  );
  seats.forEach((p, i) => heads.setMatrixAt(i, m.makeTranslation(p.x, p.y + 0.52, p.z)));
  scene.add(heads);

  // cobertura da arquibancada principal
  const steel = mat("#1f2937");
  mesh(scene, new THREE.BoxGeometry(L + 18, 0.4, 11), steel, 0, 16, -W / 2 - 18);
  for (let x = -L / 2 - 8; x <= L / 2 + 8; x += 17.6)
    mesh(scene, new THREE.CylinderGeometry(0.2, 0.2, 16), steel, x, 8, -W / 2 - 23);
}

interface Body {
  root: THREE.Group;
  legs: THREE.Group[];
  knees: THREE.Group[];
  arms: THREE.Group[];
  phase: number;
  px: number;
  pz: number;
}

const SKINS = ["#f1c7a3", "#c98e66", "#8d5a3b", "#5c3a27"];
const HAIRS = ["#17110d", "#3b2618", "#6b4a2b", "#b58a4a"];

/** Corpo com proporções humanas (cabeça ≈ 1/8 da altura), em metros. */
function buildBody(shirt: string, number: number, seed: number): Body {
  const root = new THREE.Group();
  const kit = mat(shirt);
  const skin = mat(SKINS[seed % 4]!);
  const shorts = mat(new THREE.Color(shirt).multiplyScalar(0.35));
  const socks = mat(shirt);
  const boot = mat("#0b0b0d");
  const group = (parent: THREE.Object3D, x: number, y: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    parent.add(g);
    return g;
  };
  /** segmento afunilado pendurado na articulação */
  const bone = (g: THREE.Group, len: number, r0: number, r1: number, m: THREE.Material) => {
    mesh(g, new THREE.CylinderGeometry(r0, r1, len, 12), m, 0, -len / 2);
    mesh(g, new THREE.SphereGeometry(r1, 10, 8), m, 0, -len);
  };

  // tronco: perfil torneado (cintura fina, peito e ombros largos), achatado na profundidade
  const profile = [
    [0, 0],
    [0.14, 0.01],
    [0.135, 0.14],
    [0.17, 0.34],
    [0.2, 0.48],
    [0.17, 0.55],
    [0.06, 0.6],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const torso = mesh(root, new THREE.LatheGeometry(profile, 16), kit, 0, 0.97);
  torso.scale.z = 0.62;
  const hips = mesh(root, new THREE.CylinderGeometry(0.14, 0.155, 0.18, 16), shorts, 0, 0.93);
  hips.scale.z = 0.7;
  mesh(root, new THREE.CylinderGeometry(0.048, 0.055, 0.1, 10), skin, 0, 1.6);
  const head = mesh(root, new THREE.SphereGeometry(0.11, 18, 14), skin, 0, 1.73);
  head.scale.set(0.92, 1.12, 1);
  const hair = mesh(
    root,
    new THREE.SphereGeometry(0.116, 18, 10, 0, Math.PI * 2, 0, 1.35),
    mat(HAIRS[(seed >> 2) % 4]!),
    0,
    1.75,
    -0.008,
  );
  hair.scale.set(0.92, 1.1, 1.02);
  hair.rotation.x = -0.25;

  const label = canvasTexture(64, 64, (c) => {
    c.fillStyle = "#fff";
    c.font = "bold 48px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(String(number), 32, 34);
  });
  const back = mesh(
    root,
    new THREE.PlaneGeometry(0.22, 0.22),
    new THREE.MeshBasicMaterial({ map: label, transparent: true }),
    0,
    1.34,
    -0.125,
  );
  back.rotation.y = Math.PI;

  const knees: THREE.Group[] = [];
  const legs = [-0.085, 0.085].map((x) => {
    const hip = group(root, x, 0.93);
    bone(hip, 0.44, 0.075, 0.05, skin);
    mesh(hip, new THREE.CylinderGeometry(0.088, 0.078, 0.25, 12), shorts, 0, -0.1);
    const knee = group(hip, 0, -0.44);
    bone(knee, 0.43, 0.052, 0.034, skin);
    mesh(knee, new THREE.CylinderGeometry(0.056, 0.038, 0.31, 12), socks, 0, -0.27);
    mesh(knee, new THREE.BoxGeometry(0.095, 0.065, 0.23), boot, 0, -0.455, 0.05);
    knees.push(knee);
    return hip;
  });
  const arms = [-1, 1].map((side) => {
    const shoulder = group(root, side * 0.215, 1.48);
    shoulder.rotation.z = side * 0.14;
    bone(shoulder, 0.29, 0.055, 0.036, skin);
    mesh(shoulder, new THREE.CylinderGeometry(0.062, 0.05, 0.18, 12), kit, 0, -0.07);
    const elbow = group(shoulder, 0, -0.29);
    elbow.rotation.x = -0.5;
    bone(elbow, 0.27, 0.036, 0.026, skin);
    return shoulder;
  });

  root.traverse((o) => (o.castShadow = true));
  root.scale.setScalar(1.3);
  return { root, legs, knees, arms, phase: Math.random() * 6, px: 0, pz: 0 };
}

export function createStadium(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#8fb8de");
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  scene.add(new THREE.HemisphereLight("#dbeafe", "#35502a", 1.7));
  const sun = new THREE.DirectionalLight("#ffedd0", 2.4);
  sun.position.set(35, 55, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 45, bottom: -45 });
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  addStadium(scene);

  const camera = new THREE.PerspectiveCamera(24, 16 / 9, 1, 500);
  const bodies = new Map<string, Body>();
  const shadowGeo = new THREE.CircleGeometry(0.6, 16);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: "#000",
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const ball = mesh(scene, new THREE.SphereGeometry(BALL, 12, 10), mat("#ffffff"));
  const ballShadow = mesh(scene, shadowGeo, shadowMat);
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.scale.setScalar(0.3);

  // nome de quem está com a bola
  const tagCanvas = document.createElement("canvas");
  tagCanvas.width = 256;
  tagCanvas.height = 56;
  const tagTexture = new THREE.CanvasTexture(tagCanvas);
  tagTexture.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTexture, depthTest: false }));
  tag.scale.set(7.3, 1.6, 1);
  scene.add(tag);
  let tagName = "";
  let focus = 0;
  let size = "";

  return {
    update(
      actors: Actor[],
      b: { x: number; y: number; z: number },
      colors: Record<"home" | "away", string>,
    ) {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      if (size !== `${w}x${h}`) {
        size = `${w}x${h}`;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      const bx = wx(b.x);
      const bz = wz(b.y);
      let holder: Actor | null = null;
      let best = 3.5;
      const seen = new Set<string>();
      for (const a of actors) {
        const key = `${a.side}:${a.id}:${a.number}:${colors[a.side]}`;
        seen.add(key);
        let body = bodies.get(key);
        if (!body) {
          body = buildBody(
            a.keeper ? "#d4d416" : colors[a.side],
            a.number,
            a.number * 7 + (a.side === "home" ? 1 : 2),
          );
          body.px = wx(a.x);
          body.pz = wz(a.y);
          bodies.set(key, body);
          scene.add(body.root);
        }
        const x = wx(a.x);
        const z = wz(a.y);
        const moved = Math.hypot(x - body.px, z - body.pz);
        // vira para onde corre; parado, olha para a bola
        const running = moved > 0.03;
        const heading = running ? Math.atan2(x - body.px, z - body.pz) : Math.atan2(bx - x, bz - z);
        const turn = Math.atan2(
          Math.sin(heading - body.root.rotation.y),
          Math.cos(heading - body.root.rotation.y),
        );
        body.root.rotation.y += turn * 0.2;
        body.phase += Math.min(0.35, moved * 1.4);
        const swing = Math.sin(body.phase) * Math.min(0.65, moved * 10);
        body.legs.forEach((leg, i) => (leg.rotation.x = (i ? -1 : 1) * swing));
        body.knees.forEach(
          (knee, i) =>
            (knee.rotation.x =
              Math.max(0, Math.sin(body.phase + (i ? 0 : Math.PI) + 1.3)) * Math.abs(swing) * 1.8),
        );
        body.root.rotation.x = Math.min(0.16, moved * 1.2);
        body.arms.forEach((arm, i) => (arm.rotation.x = (i ? 1 : -1) * swing * 0.8));
        if (a.kick && body.legs[1] && body.knees[1]) {
          body.legs[1].rotation.x = -1.2;
          body.knees[1].rotation.x = 0.3;
        }
        const dive = a.dive ?? 0;
        if (dive) body.root.rotation.y = Math.atan2(bx - x, 0);
        body.root.rotation.z = dive * 1.35 * (x > 0 ? 1 : -1);
        body.root.position.set(x, Math.abs(dive) * 0.5, z + dive * 2.2);
        body.px = x;
        body.pz = z;
        const d = Math.hypot(x - bx, z - bz);
        if (d < best) {
          best = d;
          holder = a;
        }
      }
      for (const [key, body] of bodies)
        if (!seen.has(key)) {
          scene.remove(body.root);
          bodies.delete(key);
        }

      ball.position.set(bx, BALL + b.z * L, bz);
      ballShadow.position.set(bx, 0.05, bz);
      tag.visible = !!holder;
      if (holder) {
        tag.position.set(wx(holder.x), 4.6, wz(holder.y));
        if (tagName !== holder.name) {
          tagName = holder.name;
          const c = tagCanvas.getContext("2d")!;
          c.clearRect(0, 0, 256, 56);
          c.fillStyle = "rgba(15,23,42,0.85)";
          c.beginPath();
          c.roundRect(0, 0, 256, 56, 28);
          c.fill();
          c.fillStyle = "#fff";
          c.font = "bold 28px sans-serif";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(holder.name, 128, 29, 236);
          tagTexture.needsUpdate = true;
        }
      }

      // câmera elevada, levemente de lado, acompanhando a bola
      focus += (bx - focus) * 0.09;
      const far = w / h < 1.6 ? 1.12 : 1;
      camera.position.set(focus * 0.6 - 10, 27 * far, 70 * far);
      camera.lookAt(focus * 0.85, 0, -3);
      // zoom de transmissão: aproxima quando a bola chega perto de uma área
      const fov = 21 - Math.min(1, Math.max(0, (Math.abs(bx) - 18) / 18)) * 4;
      camera.fov += (fov - camera.fov) * 0.05;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const material of [m.material].flat()) {
          if (!material) continue;
          (material as THREE.MeshBasicMaterial).map?.dispose();
          material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
