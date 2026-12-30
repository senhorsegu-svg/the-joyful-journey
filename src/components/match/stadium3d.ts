// Cena 3D da partida (Three.js). Recebe as posições calculadas em Pitch2D (0..1) e só desenha.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

const L = 105;
const W = 68;
const BALL = 0.18; // proporcional aos jogadores (ampliados 1,3x)
const wx = (u: number) => (u - 0.5) * L;
const wz = (v: number) => (v - 0.5) * W;

export type CameraView = "diagonal" | "lateral" | "gol" | "tatica";
export type Anim = "cabeceio" | "desarme" | "comemora" | "defesa";

/** relógio e empolgação compartilhados com o shader da torcida */
const crowdTime = { value: 0 };
const crowdHype = { value: 0.12 };

function cheering(material: THREE.MeshLambertMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms["uTime"] = crowdTime;
    shader.uniforms["uHype"] = crowdHype;
    shader.vertexShader =
      "uniform float uTime;\nuniform float uHype;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed.y += max(0.0, sin(uTime * 7.0 + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3)) * uHype;",
      );
  };
  return material;
}

export interface Actor {
  anim?: Anim | undefined;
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
    cheering(new THREE.MeshLambertMaterial()),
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
    cheering(mat("#b98a6a")),
    seats.length,
  );
  seats.forEach((p, i) => heads.setMatrixAt(i, m.makeTranslation(p.x, p.y + 0.52, p.z)));
  scene.add(heads);

  // torres de refletores
  const lamp = new THREE.MeshBasicMaterial({ color: "#fffbe6" });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * (L / 2 + 20);
      const z = sz * (W / 2 + (sz < 0 ? 26 : 12));
      mesh(scene, new THREE.CylinderGeometry(0.35, 0.6, 30, 8), mat("#475569"), x, 15, z);
      const panel = mesh(scene, new THREE.BoxGeometry(6, 3, 0.6), lamp, x, 31, z);
      panel.lookAt(0, 0, 0);
    }

  // cobertura da arquibancada principal
  const steel = mat("#1f2937");
  mesh(scene, new THREE.BoxGeometry(L + 18, 0.4, 11), steel, 0, 16, -W / 2 - 18);
  for (let x = -L / 2 - 8; x <= L / 2 + 8; x += 17.6)
    mesh(scene, new THREE.CylinderGeometry(0.2, 0.2, 16), steel, x, 8, -W / 2 - 23);
}

// Modelo dos atletas: Universal Animation Library, de Quaternius (CC0).
interface Body {
  root: THREE.Group;
  bones: Record<string, THREE.Bone>;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  current: string;
  px: number;
  pz: number;
  speed: number;
}

interface Model {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

const SKINS = ["#f1c7a3", "#c98e66", "#8d5a3b", "#5c3a27"];
const HAIRS = ["#17110d", "#3b2618", "#6b4a2b", "#b58a4a"];
const kits = new Map<string, THREE.BufferGeometry>();

/** Pinta o manequim: cada vértice vira camisa, calção, pele, meião, chuteira ou cabelo conforme o osso. */
function dressed(skinned: THREE.SkinnedMesh, shirt: string, seed: number) {
  const key = `${shirt}:${seed % 16}`;
  const cached = kits.get(key);
  if (cached) return cached;
  const geo = skinned.geometry.clone();
  const { position, skinIndex, skinWeight } = geo.attributes as Record<
    string,
    THREE.BufferAttribute
  >;
  const bones = skinned.skeleton.bones;
  const at = (name: string) =>
    bones.find((bone) => bone.name === name)?.getWorldPosition(new THREE.Vector3()) ??
    new THREE.Vector3();
  const knee = at("calf_l").y;
  const hip = at("thigh_l").y;
  const head = at("Head");
  const sleeve =
    Math.abs(at("upperarm_l").x) + 0.55 * Math.abs(at("lowerarm_l").x - at("upperarm_l").x);
  const color = {
    shirt: new THREE.Color(shirt),
    shorts: new THREE.Color(shirt).multiplyScalar(0.25),
    sock: new THREE.Color(shirt).lerp(new THREE.Color("#ffffff"), 0.15),
    skin: new THREE.Color(SKINS[seed % 4]!),
    hair: new THREE.Color(HAIRS[(seed >> 2) % 4]!),
    boot: new THREE.Color("#101014"),
  };
  const colors = new Float32Array(position!.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < position!.count; i++) {
    let joint = 0;
    let best = -1;
    for (let k = 0; k < 4; k++)
      if (skinWeight!.getComponent(i, k) > best) {
        best = skinWeight!.getComponent(i, k);
        joint = skinIndex!.getComponent(i, k);
      }
    const name = bones[joint]!.name;
    skinned.getVertexPosition(i, p).applyMatrix4(skinned.matrixWorld);
    let part: keyof typeof color = "skin";
    if (/^(spine|clavicle)/.test(name)) part = "shirt";
    else if (name === "pelvis") part = "shorts";
    else if (/^upperarm/.test(name)) part = Math.abs(p.x) < sleeve ? "shirt" : "skin";
    else if (/^thigh/.test(name)) part = p.y > knee + (hip - knee) * 0.4 ? "shorts" : "skin";
    else if (/^calf/.test(name)) part = p.y < knee - 0.07 ? "sock" : "skin";
    else if (/^(foot|ball)/.test(name)) part = "boot";
    else if (
      name === "Head" &&
      (p.y > head.y + 0.15 || (p.z < head.z - 0.02 && p.y > head.y + 0.05))
    )
      part = "hair";
    color[part].toArray(colors, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  kits.set(key, geo);
  return geo;
}

function buildBody(model: Model, shirt: string, number: number, seed: number): Body {
  const root = new THREE.Group();
  const figure = cloneSkinned(model.scene);
  root.add(figure);
  root.updateMatrixWorld(true);
  const bones: Record<string, THREE.Bone> = {};
  const skins: THREE.SkinnedMesh[] = [];
  figure.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones[o.name] = o as THREE.Bone;
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh);
  });
  for (const skinned of skins) {
    skinned.skeleton.update();
    skinned.geometry = dressed(skinned, shirt, seed);
    skinned.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    skinned.castShadow = true;
    skinned.frustumCulled = false;
  }
  // número nas costas, preso ao tronco
  const label = canvasTexture(64, 64, (c) => {
    c.fillStyle = "#fff";
    c.font = "bold 50px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(String(number), 32, 34);
  });
  const back = mesh(
    root,
    new THREE.PlaneGeometry(0.24, 0.24),
    new THREE.MeshBasicMaterial({ map: label, transparent: true }),
    0,
    1.33,
    -0.17,
  );
  back.rotation.y = Math.PI;
  root.updateMatrixWorld(true);
  bones["spine_03"]?.attach(back);

  const mixer = new THREE.AnimationMixer(figure);
  const actions = Object.fromEntries(
    model.clips.map((clip) => [clip.name, mixer.clipAction(clip)]),
  );
  actions["Idle_Loop"]?.play();
  mixer.update(Math.random() * 2);
  root.scale.setScalar(1.45);
  return { root, bones, mixer, actions, current: "Idle_Loop", px: 0, pz: 0, speed: 0 };
}

/** Escolhe a animação pela velocidade (ou pelo gesto) e faz a transição suave. */
function animate(body: Body, speed: number, anim: Anim | undefined, dt: number) {
  const [name, pace]: [string, number] =
    anim === "comemora"
      ? ["Dance_Loop", 1]
      : anim === "cabeceio"
        ? ["Jump_Loop", 1]
        : speed < 0.6
          ? ["Idle_Loop", 1]
          : speed < 3.5
            ? ["Walk_Loop", speed / 2]
            : speed < 8
              ? ["Jog_Fwd_Loop", speed / 5.5]
              : ["Sprint_Loop", speed / 10];
  const next = body.actions[name];
  if (next && body.current !== name) {
    body.actions[body.current]?.fadeOut(0.2);
    next.reset().fadeIn(0.2).play();
    body.current = name;
  }
  body.actions[body.current]?.setEffectiveTimeScale(Math.max(0.7, Math.min(1.6, pace)));
  body.mixer.update(dt);
}

const swingAxis = new THREE.Vector3();
const swing = new THREE.Quaternion();
const parentTurn = new THREE.Quaternion();

/** Gira um osso no eixo lateral do atleta, por cima da animação (negativo = para a frente). */
function bend(body: Body, bone: string, angle: number) {
  const target = body.bones[bone];
  if (!target?.parent) return;
  swingAxis.set(1, 0, 0).applyQuaternion(body.root.quaternion);
  swing.setFromAxisAngle(swingAxis, angle);
  target.parent.getWorldQuaternion(parentTurn);
  target.quaternion.premultiply(parentTurn.clone().invert().multiply(swing).multiply(parentTurn));
  target.updateMatrixWorld(true);
}

export async function createStadium(canvas: HTMLCanvasElement) {
  const gltf = await new GLTFLoader().loadAsync("/models/player.glb");
  const model: Model = { scene: gltf.scene, clips: gltf.animations };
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
  const ball = mesh(
    scene,
    new THREE.SphereGeometry(BALL, 16, 12),
    new THREE.MeshLambertMaterial({
      map: canvasTexture(128, 64, (c) => {
        c.fillStyle = "#fff";
        c.fillRect(0, 0, 128, 64);
        c.fillStyle = "#111827";
        for (let i = 0; i < 14; i++) c.fillRect((i * 37) % 128, (i * 23) % 56, 9, 9);
      }),
    }),
  );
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
  let last = performance.now();
  let view: CameraView = "diagonal";
  let zoom = 1;
  let lastBall = new THREE.Vector2();

  // anel no chão de quem tem a bola
  const ring = mesh(
    scene,
    new THREE.RingGeometry(0.9, 1.15, 32),
    new THREE.MeshBasicMaterial({ color: "#fde047", depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  const eye = new THREE.Vector3(-30, 30, 66);
  const aim = new THREE.Vector3();

  return {
    setCamera(next: CameraView, scale: number) {
      view = next;
      zoom = scale;
    },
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
      const tick = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (tick - last) / 1000));
      last = tick;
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
            model,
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
        const running = moved > 0.02;
        const heading = running ? Math.atan2(x - body.px, z - body.pz) : Math.atan2(bx - x, bz - z);
        const turn = Math.atan2(
          Math.sin(heading - body.root.rotation.y),
          Math.cos(heading - body.root.rotation.y),
        );
        body.root.rotation.y += turn * 0.2;
        body.speed += (moved / dt - body.speed) * 0.15;
        animate(body, body.speed, a.anim, dt);
        body.root.rotation.x = 0;
        const dive = a.dive ?? 0;
        if (dive) body.root.rotation.y = Math.atan2(bx - x, 0);
        body.root.rotation.z = dive * 1.35 * (x > 0 ? 1 : -1);
        body.root.position.set(x, Math.abs(dive) * 0.5, z + dive * 2.2);
        // gestos aplicados por cima da animação do esqueleto
        body.root.updateMatrixWorld(true);
        if (a.kick) {
          bend(body, "thigh_r", -1.0);
          bend(body, "calf_r", 0.25);
        }
        if (a.anim === "cabeceio") {
          body.root.position.y = 0.9;
          bend(body, "spine_02", 0.45);
        } else if (a.anim === "desarme") {
          body.root.rotation.x = -1.15;
          body.root.position.y = 0.25;
          bend(body, "thigh_r", -0.5);
        } else if (a.anim === "defesa" || dive) {
          bend(body, "upperarm_l", -2.2);
          bend(body, "upperarm_r", -2.2);
        }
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
      // a bola rola no sentido do movimento
      ball.rotation.z -= (bx - lastBall.x) / BALL;
      ball.rotation.x += (bz - lastBall.y) / BALL;
      lastBall.set(bx, bz);
      ring.visible = !!holder;
      if (holder) ring.position.set(wx(holder.x), 0.07, wz(holder.y));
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

      const now = performance.now() / 1000;
      crowdTime.value = now;
      crowdHype.value +=
        ((actors.some((p) => p.anim === "comemora") ? 0.75 : 0.12) - crowdHype.value) * 0.08;

      // acompanha a bola e antecipa a área; cada ângulo tem posição própria
      focus += (bx - focus) * 0.06;
      const far = w / h < 1.6 ? 1.12 : 1;
      const side = focus >= 0 ? 1 : -1;
      const [from, to] = {
        diagonal: [
          new THREE.Vector3(focus * 0.6 - 30, 30, 62),
          new THREE.Vector3(focus * 0.85, 0, -3),
        ],
        lateral: [new THREE.Vector3(focus * 0.7, 25, 68), new THREE.Vector3(focus * 0.85, 0, -2)],
        gol: [new THREE.Vector3(side * 88, 24, 20), new THREE.Vector3(focus * 0.6, 0, 0)],
        tatica: [new THREE.Vector3(0, 118, 62), new THREE.Vector3(0, 0, 2)],
      }[view] as [THREE.Vector3, THREE.Vector3];
      eye.lerp(from.multiplyScalar(far), 0.06);
      aim.lerp(to, 0.08);
      camera.position.copy(eye);
      camera.lookAt(aim);
      // zoom de transmissão perto das áreas, somado ao escolhido pelo treinador
      const near = view === "tatica" ? 0 : Math.min(1, Math.max(0, (Math.abs(bx) - 18) / 18));
      camera.fov += (((view === "tatica" ? 32 : 21) - near * 4) / zoom - camera.fov) * 0.08;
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
      kits.clear();
      renderer.dispose();
    },
  };
}
