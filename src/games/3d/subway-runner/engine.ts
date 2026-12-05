import * as THREE from "three";
import { RunnerAudio } from "./audio";
import type { RunnerEngineOptions, RunnerHudState, RunnerPowerUp, RunnerStatus } from "./types";

const LANES = [-3.15, 0, 3.15] as const;
const TRACK_LENGTH = 112;
const TRACK_WIDTH = 2.65;
const COIN_COUNT = 84;
const OBSTACLE_COUNT = 22;
const POWER_DURATION = 10;

type ObstacleKind = "train" | "barrier" | "overhead";
type Obstacle = { root: THREE.Group; active: boolean; lane: number; z: number; kind: ObstacleKind; warningAt: number };
type Coin = { root: THREE.Group; active: boolean; lane: number; z: number; collected: boolean; phase: number };
type Particle = { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; maxLife: number };
type LimbRig = { upper: THREE.Group; lower: THREE.Group; foot: THREE.Mesh };

const mat = (color: THREE.ColorRepresentation, roughness = 0.65, metalness = 0): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const physical = (color: THREE.ColorRepresentation, roughness: number, metalness: number, clearcoat = 0.25): THREE.MeshPhysicalMaterial =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat, clearcoatRoughness: 0.24 });

function box(parent: THREE.Object3D, size: [number, number, number], material: THREE.Material, position: [number, number, number]): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent: THREE.Object3D, radiusTop: number, radiusBottom: number, height: number, material: THREE.Material, position: [number, number, number], segments = 16): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeCanvasTexture(draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void, width = 512, height = 512): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) draw(context, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function createMaterials(): Record<string, THREE.Material> {
  const steelTexture = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#5d6870"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i += 1) {
      const y = Math.random() * h;
      ctx.fillStyle = Math.random() > 0.5 ? "rgba(235,241,245,.13)" : "rgba(15,22,28,.18)";
      ctx.fillRect(0, y, w, Math.random() * 2 + 0.5);
    }
  }, 512, 256);
  const brickTexture = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#75483c"; ctx.fillRect(0, 0, w, h);
    const colors = ["#9a5d48", "#824a3d", "#603d36", "#b06d50"];
    const rows = 12; const brickH = h / rows;
    for (let row = 0; row < rows; row += 1) {
      const offset = row % 2 ? -w / 10 : 0;
      for (let x = offset; x < w; x += w / 5) {
        ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
        ctx.fillRect(x + 2, row * brickH + 2, w / 5 - 4, brickH - 4);
      }
    }
    ctx.strokeStyle = "rgba(28,24,22,.65)"; ctx.lineWidth = 5;
    for (let row = 0; row <= rows; row += 1) {
      ctx.beginPath(); ctx.moveTo(0, row * brickH); ctx.lineTo(w, row * brickH); ctx.stroke();
    }
  });
  const gravelTexture = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#4d4b46"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 15000; i += 1) {
      const shade = 55 + Math.random() * 90;
      ctx.fillStyle = `rgba(${shade},${shade * .94},${shade * .84},.75)`;
      ctx.beginPath(); ctx.ellipse(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2, Math.random() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
  });
  const asphaltTexture = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#393b3b"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i += 1) {
      const shade = 45 + Math.random() * 35;
      ctx.fillStyle = `rgba(${shade},${shade},${shade},.5)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
  });
  const glassTexture = makeCanvasTexture((ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, "#182f3c"); gradient.addColorStop(.48, "#5e8491"); gradient.addColorStop(.52, "#263e4c"); gradient.addColorStop(1, "#101e2c");
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.moveTo(w * .08, 0); ctx.lineTo(w * .34, 0); ctx.lineTo(w * .08, h); ctx.fill();
  }, 256, 128);
  const metal = physical("#9ca7ad", 0.27, 0.9);
  metal.map = steelTexture;
  const brick = mat("#ffffff", 0.92); brick.map = brickTexture;
  const gravel = mat("#ffffff", 1); gravel.map = gravelTexture;
  const asphalt = mat("#ffffff", 0.98); asphalt.map = asphaltTexture;
  const glass = physical("#ffffff", 0.12, 0.55, 0.9); glass.map = glassTexture;
  return {
    rail: metal,
    sleeper: mat("#50372a", 0.9),
    gravel,
    asphalt,
    brick,
    glass,
    trainBlue: physical("#e1e5e4", 0.28, 0.62, 0.8),
    trainDark: physical("#253640", 0.34, 0.52),
    stripe: physical("#f0a72d", 0.35, 0.38),
    rubber: mat("#15191d", 0.88),
    gold: new THREE.MeshPhysicalMaterial({ color: "#ffca38", metalness: 0.88, roughness: 0.16, emissive: "#9b5d06", emissiveIntensity: 0.34, clearcoat: 1 }),
    glow: new THREE.MeshBasicMaterial({ color: "#ffd34e", toneMapped: false }),
    barrier: mat("#e2c9a1", 0.72),
    red: new THREE.MeshStandardMaterial({ color: "#d83c32", roughness: 0.35, emissive: "#9d160d", emissiveIntensity: 0.35 }),
    hoodie: physical("#ed6a3a", 0.72, 0.04),
    pants: mat("#24384b", 0.78),
    skin: mat("#b97854", 0.72),
    shoe: physical("#f3eee1", 0.38, 0.12),
    cap: mat("#1d2b3a", 0.48),
    inspector: physical("#303d50", 0.55, 0.12),
  };
}

function makeTrain(materials: Record<string, THREE.Material>, length = 15): THREE.Group {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 3.1, length), materials.trainBlue);
  body.position.y = 1.95; body.castShadow = true; body.receiveShadow = true; root.add(body);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, length, 16, 1, false, 0, Math.PI), materials.trainDark);
  roof.rotation.x = Math.PI / 2; roof.rotation.z = Math.PI / 2; roof.scale.set(1, 1, 1.02); roof.position.y = 3.47; root.add(roof);
  box(root, [2.61, 0.28, length], materials.stripe, [0, 1.05, 0]);
  box(root, [2.6, 0.12, length], materials.trainDark, [0, 0.55, 0]);
  const windowMat = materials.glass;
  for (let z = -length / 2 + 1.2; z < length / 2 - 0.4; z += 2.05) {
    box(root, [0.035, 0.92, 1.48], windowMat, [1.285, 2.55, z]);
    box(root, [0.035, 0.92, 1.48], windowMat, [-1.285, 2.55, z]);
    box(root, [0.07, 1.05, 0.09], materials.trainDark, [1.31, 2.55, z - 0.79]);
    box(root, [0.07, 1.05, 0.09], materials.trainDark, [-1.31, 2.55, z - 0.79]);
  }
  for (const side of [-1, 1]) {
    for (let z = -length / 2 + 1.6; z < length / 2; z += 4.5) {
      for (const offset of [-0.68, 0.68]) {
        const wheel = cylinder(root, 0.37, 0.37, 0.2, materials.rubber, [side * 1.1, 0.58, z + offset], 20);
        wheel.rotation.z = Math.PI / 2;
        const hub = cylinder(root, 0.14, 0.14, 0.22, materials.rail, [side * 1.1, 0.58, z + offset], 16);
        hub.rotation.z = Math.PI / 2;
        void wheel; void hub;
      }
    }
    box(root, [0.12, 0.42, length - 1], materials.trainDark, [side * 1.28, 0.84, 0]);
  }
  for (const side of [-1, 1]) {
    const lamp = new THREE.PointLight("#fff0c2", 2.1, 13, 2);
    lamp.position.set(side * 0.68, 1.2, length / 2 + 0.05); root.add(lamp);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), materials.glow);
    lens.position.set(side * 0.68, 1.2, length / 2 + 0.12); root.add(lens);
  }
  box(root, [0.9, 0.35, 0.42], materials.trainDark, [0, 0.55, length / 2 + 0.2]);
  return root;
}

function makeBarrier(materials: Record<string, THREE.Material>, overhead: boolean): THREE.Group {
  const group = new THREE.Group();
  if (overhead) {
    box(group, [2.7, 0.28, 0.34], materials.barrier, [0, 2.05, 0]);
    for (const x of [-1.15, 1.15]) box(group, [0.16, 2.25, 0.18], materials.red, [x, 1.0, 0]);
  } else {
    box(group, [2.5, 0.95, 0.55], materials.barrier, [0, 0.52, 0]);
    box(group, [2.52, 0.14, 0.57], materials.red, [0, 0.78, 0]);
    for (let x = -1.0; x <= 1.01; x += 0.5) {
      const stripe = box(group, [0.22, 0.72, 0.59], materials.red, [x, 0.5, 0]);
      stripe.rotation.z = -0.35;
    }
  }
  return group;
}

function makeCharacter(materials: Record<string, THREE.Material>, inspector = false): { root: THREE.Group; leftArm: LimbRig; rightArm: LimbRig; leftLeg: LimbRig; rightLeg: LimbRig; torso: THREE.Group; head: THREE.Group } {
  const root = new THREE.Group();
  const torso = new THREE.Group(); torso.position.y = 1.22; root.add(torso);
  const hoodie = new THREE.Mesh(new THREE.CapsuleGeometry(0.43, 0.75, 5, 10), inspector ? materials.inspector : materials.hoodie);
  hoodie.castShadow = true; hoodie.receiveShadow = true; torso.add(hoodie);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 0.12), inspector ? materials.inspector : materials.hoodie);
  chest.position.set(0, 0.18, 0.38); torso.add(chest);
  const head = new THREE.Group(); head.position.set(0, 0.78, 0); torso.add(head);
  const skin = new THREE.Mesh(new THREE.SphereGeometry(0.29, 24, 18), materials.skin); skin.scale.set(0.9, 1.08, 0.88); skin.castShadow = true; head.add(skin);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), materials.cap);
  cap.position.y = 0.13; head.add(cap);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.3), materials.cap); brim.position.set(0, 0.11, 0.22); head.add(brim);
  const arm = (side: number): LimbRig => {
    const upper = new THREE.Group(); upper.position.set(side * 0.48, 0.42, 0); torso.add(upper);
    const upperMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.4, 4, 8), inspector ? materials.inspector : materials.hoodie);
    upperMesh.position.y = -0.25; upperMesh.castShadow = true; upper.add(upperMesh);
    const lower = new THREE.Group(); lower.position.y = -0.48; upper.add(lower);
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.34, 4, 8), materials.skin);
    forearm.position.y = -0.22; forearm.castShadow = true; lower.add(forearm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), materials.skin); hand.position.y = -0.46; lower.add(hand);
    return { upper, lower, foot: hand };
  };
  const leg = (side: number): LimbRig => {
    const upper = new THREE.Group(); upper.position.set(side * 0.22, 0.72, 0); root.add(upper);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.46, 4, 9), materials.pants);
    thigh.position.y = -0.29; thigh.castShadow = true; upper.add(thigh);
    const lower = new THREE.Group(); lower.position.y = -0.55; upper.add(lower);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.38, 4, 8), materials.pants);
    shin.position.y = -0.24; shin.castShadow = true; lower.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.17, 0.52), materials.shoe);
    shoe.position.set(0, -0.48, 0.12); shoe.castShadow = true; lower.add(shoe);
    return { upper, lower, foot: shoe };
  };
  const leftArm = arm(-1); const rightArm = arm(1);
  const leftLeg = leg(-1); const rightLeg = leg(1);
  return { root, leftArm, rightArm, leftLeg, rightLeg, torso, head };
}

export class SubwayRunnerEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly clock = new THREE.Clock();
  private readonly materials: Record<string, THREE.Material>;
  private readonly audio = new RunnerAudio();
  private readonly options: RunnerEngineOptions;
  private readonly world = new THREE.Group();
  private readonly movingWorld = new THREE.Group();
  private readonly coinsGroup = new THREE.Group();
  private readonly obstaclesGroup = new THREE.Group();
  private readonly particlesGroup = new THREE.Group();
  private readonly player: ReturnType<typeof makeCharacter>;
  private readonly inspector: ReturnType<typeof makeCharacter>;
  private readonly dog = new THREE.Group();
  private readonly dogLegs: THREE.Mesh[] = [];
  private readonly sleepers: THREE.Mesh[] = [];
  private readonly skyline: THREE.Group[] = [];
  private readonly coins: Coin[] = [];
  private readonly obstacles: Obstacle[] = [];
  private readonly particles: Particle[] = [];
  private readonly particleMaterials = new Map<string, THREE.MeshBasicMaterial>();
  private readonly coinLights: THREE.PointLight[] = [];
  private readonly playerLight = new THREE.PointLight("#ff9b45", 0, 5);
  private readonly powerupMeshes = new Map<RunnerPowerUp, THREE.Group>();
  private raf = 0;
  private disposed = false;
  private status: RunnerStatus = "ready";
  private lane = 1;
  private laneX = 0;
  private laneTarget = 0;
  private vertical = 0;
  private verticalVelocity = 0;
  private action: "run" | "jump" | "slide" | "jetpack" | "fall" = "run";
  private actionTimer = 0;
  private distance = 0;
  private score = 0;
  private coinsCollected = 0;
  private speed = 18;
  private spawnTimer = 0;
  private hudTimer = 0;
  private stumble = 0;
  private shield = false;
  private hoverboard = false;
  private hoverboardGroup = new THREE.Group();
  private activePowerUps: Partial<Record<RunnerPowerUp, number>> = {};
  private skinIndex = 0;
  private readonly skins = ["#ed6a3a", "#45a9d7", "#b36bd1"];
  private readonly tempVector = new THREE.Vector3();

  constructor(private readonly canvas: HTMLCanvasElement, options: RunnerEngineOptions) {
    this.options = options;
    this.materials = createMaterials();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 260);
    this.camera.position.set(0, 6.1, 12.4);
    this.camera.lookAt(0, 1.4, -8);
    this.scene.background = new THREE.Color("#f3b978");
    this.scene.fog = new THREE.FogExp2("#d99c70", 0.0095);
    this.scene.add(this.world);
    this.world.add(this.movingWorld, this.coinsGroup, this.obstaclesGroup, this.particlesGroup);
    this.addLighting();
    this.buildEnvironment();
    this.player = makeCharacter(this.materials);
    this.player.root.position.set(0, 0.35, 3.2);
    this.world.add(this.player.root);
    this.playerLight.position.set(0, 2.2, 3.1);
    this.world.add(this.playerLight);
    this.inspector = makeCharacter(this.materials, true);
    this.inspector.root.scale.setScalar(0.78);
    this.inspector.root.position.set(-0.8, 0.35, 7.2);
    this.world.add(this.inspector.root);
    this.buildDog();
    this.buildHoverboard();
    this.buildPools();
    this.resize();
    window.addEventListener("resize", this.resize);
    this.emitHud();
    this.raf = requestAnimationFrame(this.loop);
  }

  private addLighting(): void {
    const hemi = new THREE.HemisphereLight("#ffe2bb", "#665047", 2.0);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight("#fff0d5", 3.1);
    sun.position.set(-22, 34, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.camera.left = -28; sun.shadow.camera.right = 28;
    sun.shadow.camera.top = 32; sun.shadow.camera.bottom = -28;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 90;
    sun.shadow.bias = -0.00018;
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight("#93b9d5", 0.7);
    fill.position.set(18, 12, -24); this.scene.add(fill);
  }

  private buildEnvironment(): void {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(44, 160), this.materials.asphalt);
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.16, -42); ground.receiveShadow = true; this.movingWorld.add(ground);
    for (let lane = 0; lane < 3; lane += 1) {
      const x = LANES[lane];
      const ballast = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 0.2, 145), this.materials.gravel);
      ballast.position.set(x, -0.06, -50); ballast.receiveShadow = true; this.movingWorld.add(ballast);
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.17, 145), this.materials.rail);
        rail.position.set(x + side * 0.92, 0.12, -50); rail.castShadow = true; rail.receiveShadow = true; this.movingWorld.add(rail);
        const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.07, 145), this.materials.trainDark);
        railBase.position.set(x + side * 0.92, 0.025, -50); this.movingWorld.add(railBase);
      }
      for (let i = 0; i < 58; i += 1) {
        const sleeper = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 0.34), this.materials.sleeper);
        sleeper.position.set(x, 0.015, 15 - i * 2.25);
        sleeper.castShadow = true; sleeper.receiveShadow = true; this.movingWorld.add(sleeper); this.sleepers.push(sleeper);
      }
      const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 145), this.materials.stripe);
      centerLine.position.set(x, 0.08, -50); this.movingWorld.add(centerLine);
    }
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4.8, 145), this.materials.brick);
      wall.position.set(side * 8.2, 2.1, -50); wall.receiveShadow = true; this.movingWorld.add(wall);
      for (let i = 0; i < 11; i += 1) {
        const pillar = box(this.movingWorld, [0.95, 5.2, 0.7], this.materials.trainDark, [side * 7.7, 2.3, -63 + i * 13]);
        pillar.material = this.materials.trainDark;
        const graffiti = box(this.movingWorld, [0.06, 0.95, 2.7], mat(i % 2 ? "#e58b47" : "#4f9ba2", 0.8), [side * 7.78, 1.55, -60 + i * 13]);
        graffiti.rotation.y = side > 0 ? 0 : Math.PI;
        void pillar; void graffiti;
      }
    }
    for (let i = 0; i < 7; i += 1) {
      const z = -22 - i * 18;
      const mast = box(this.movingWorld, [0.12, 8, 0.12], this.materials.rail, [-5.2, 4, z]);
      const arm = box(this.movingWorld, [10.4, 0.12, 0.12], this.materials.rail, [0, 7.9, z]);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 10.5, 6), this.materials.rail);
      wire.rotation.z = Math.PI / 2; wire.position.set(0, 7.55, z); this.movingWorld.add(wire);
      void mast; void arm;
    }
    for (let i = 0; i < 9; i += 1) {
      const bridge = new THREE.Group(); bridge.position.set(0, 6.7, -17 - i * 31);
      box(bridge, [17, 0.42, 1.2], this.materials.trainDark, [0, 0, 0]);
      for (const x of [-7.8, 7.8]) box(bridge, [0.4, 6.8, 1], this.materials.trainDark, [x, -3.2, 0]);
      this.movingWorld.add(bridge);
    }
    for (let i = 0; i < 38; i += 1) {
      const height = 9 + Math.random() * 25;
      const width = 3.2 + Math.random() * 4.8;
      const building = new THREE.Group();
      building.position.set((i % 2 ? 1 : -1) * (14 + Math.random() * 23), height / 2 - 0.3, -20 - Math.floor(i / 2) * 14);
      box(building, [width, height, 5 + Math.random() * 5], mat(["#b16e52", "#8c7a73", "#677e88", "#d3a67a"][i % 4], 0.82), [0, 0, 0]);
      for (let y = -height / 2 + 1.4; y < height / 2 - 0.5; y += 2.1) {
        for (let x = -width / 2 + 0.75; x < width / 2 - 0.4; x += 1.25) {
          const windowMesh = box(building, [0.045, 0.85, 0.65], this.materials.glass, [Math.sign(building.position.x) * (width / 2 + 0.03), y, x]);
          windowMesh.castShadow = false;
        }
      }
      this.movingWorld.add(building); this.skyline.push(building);
    }
    const signal = new THREE.Group(); signal.position.set(-5.25, 0, -14);
    box(signal, [0.16, 4.1, 0.16], this.materials.rail, [0, 2, 0]);
    box(signal, [0.7, 1.5, 0.42], this.materials.trainDark, [0, 3.55, 0]);
    for (let i = 0; i < 3; i += 1) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), i === 1 ? this.materials.red : this.materials.glow);
      lamp.position.set(0, 3.95 - i * 0.42, 0.23); signal.add(lamp);
    }
    this.movingWorld.add(signal);
    const parked = makeTrain(this.materials, 28);
    parked.position.set(-8.5, 0, -24); this.movingWorld.add(parked);
  }

  private buildDog(): void {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.5), this.materials.inspector);
    body.position.y = 0.58; body.castShadow = true; this.dog.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), this.materials.trainDark);
    head.position.set(0, 0.68, 0.38); this.dog.add(head);
    const eyeMat = new THREE.MeshBasicMaterial({ color: "#ff4d42" });
    for (const x of [-0.11, 0.11]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
      eye.position.set(x, 0.73, 0.58); this.dog.add(eye);
    }
    for (const x of [-0.3, 0.3]) for (const z of [-0.12, 0.2]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.38, 8), this.materials.rubber);
      leg.position.set(x, 0.28, z); this.dog.add(leg); this.dogLegs.push(leg);
    }
    this.dog.position.set(0.8, 0, 8.2);
    this.world.add(this.dog);
  }

  private buildHoverboard(): void {
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.13, 0.62), physical("#20c9e8", 0.25, 0.72, 0.9));
    board.position.y = 0.28; this.hoverboardGroup.add(board);
    for (const x of [-0.4, 0.4]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 18), new THREE.MeshBasicMaterial({ color: "#28e5ff", toneMapped: false }));
      ring.rotation.y = Math.PI / 2; ring.position.set(x, 0.08, 0); this.hoverboardGroup.add(ring);
    }
    this.player.root.add(this.hoverboardGroup);
    this.hoverboardGroup.visible = false;
  }

  private buildPools(): void {
    const coinGeometry = new THREE.TorusGeometry(0.27, 0.085, 12, 28);
    for (let i = 0; i < COIN_COUNT; i += 1) {
      const root = new THREE.Group();
      const coin = new THREE.Mesh(coinGeometry, this.materials.gold);
      coin.castShadow = true; root.add(coin);
      root.visible = false; this.coinsGroup.add(root);
      this.coins.push({ root, active: false, lane: 1, z: -20, collected: false, phase: Math.random() * Math.PI * 2 });
    }
    for (let i = 0; i < 6; i += 1) {
      const light = new THREE.PointLight("#ffc94b", 0, 4, 2);
      this.coinsGroup.add(light);
      this.coinLights.push(light);
    }
    for (let i = 0; i < OBSTACLE_COUNT; i += 1) {
      const root = new THREE.Group();
      const train = makeTrain(this.materials, 13);
      train.position.z = -1.5;
      const low = makeBarrier(this.materials, false);
      const high = makeBarrier(this.materials, true);
      root.add(train, low, high);
      root.userData = { train, low, high };
      root.visible = false;
      this.obstaclesGroup.add(root);
      this.obstacles.push({ root, active: false, lane: 1, z: -100, kind: "barrier", warningAt: 0 });
    }
    for (let i = 0; i < 80; i += 1) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), this.getParticleMaterial("#d4c0a8"));
      mesh.visible = false;
      this.particlesGroup.add(mesh);
      this.particles.push({ mesh, velocity: new THREE.Vector3(), life: 0, maxLife: 0.6 });
    }
    const jetpack = new THREE.Group();
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.36), this.materials.trainDark); pack.position.y = 1.45; jetpack.add(pack);
    for (const x of [-0.24, 0.24]) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.75, 10), new THREE.MeshBasicMaterial({ color: "#ff8d32", toneMapped: false }));
      flame.rotation.x = Math.PI; flame.position.set(x, 0.83, 0.05); jetpack.add(flame);
      const light = new THREE.PointLight("#ff772a", 2.5, 4); light.position.set(x, 0.55, 0.1); jetpack.add(light);
    }
    this.powerupMeshes.set("jetpack", jetpack);
    const sneakerGlow = new THREE.Group();
    for (const x of [-0.22, 0.22]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 18), new THREE.MeshBasicMaterial({ color: "#4ae7ff", toneMapped: false }));
      ring.position.set(x, 0.2, 0.08); sneakerGlow.add(ring);
    }
    this.powerupMeshes.set("sneakers", sneakerGlow);
    const magnet = new THREE.Group();
    const magnetMesh = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 12, 24, Math.PI), new THREE.MeshPhysicalMaterial({ color: "#f24b59", metalness: 0.65, roughness: 0.22 }));
    magnetMesh.rotation.z = Math.PI; magnet.add(magnetMesh); this.powerupMeshes.set("magnet", magnet);
    const multiplier = new THREE.Group();
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 1), new THREE.MeshPhysicalMaterial({ color: "#ffd34f", metalness: 0.7, roughness: 0.16, emissive: "#9c6b0b", emissiveIntensity: 0.6 }));
    multiplier.add(star); this.powerupMeshes.set("multiplier", multiplier);
  }

  start(): void {
    if (this.status === "running") return;
    this.audio.unlock();
    this.audio.play("start");
    this.status = "running";
    this.options.onStart();
    this.emitHud();
  }

  restart(): void {
    this.status = "ready";
    this.lane = 1;
    this.laneX = 0;
    this.laneTarget = 0;
    this.vertical = 0;
    this.verticalVelocity = 0;
    this.action = "run";
    this.actionTimer = 0;
    this.distance = 0;
    this.score = 0;
    this.coinsCollected = 0;
    this.speed = 18;
    this.spawnTimer = 0;
    this.hudTimer = 0;
    this.stumble = 0;
    this.shield = false;
    this.hoverboard = false;
    this.hoverboardGroup.visible = false;
    this.activePowerUps = {};
    this.audio.resetCombo();
    this.player.root.position.set(0, 0.35, 3.2);
    this.player.root.rotation.set(0, 0, 0);
    this.player.root.scale.set(1, 1, 1);
    this.player.torso.rotation.set(0, 0, 0);
    this.inspector.root.position.set(-0.8, 0.35, 7.2);
    this.inspector.root.rotation.set(0, 0, 0);
    for (const coin of this.coins) {
      coin.active = false;
      coin.root.visible = false;
    }
    for (const obstacle of this.obstacles) {
      obstacle.active = false;
      obstacle.root.visible = false;
    }
    for (const group of this.powerupMeshes.values()) {
      group.userData = {};
      group.visible = false;
    }
    for (const particle of this.particles) {
      particle.life = 0;
      particle.mesh.visible = false;
    }
    this.camera.position.set(0, 6.1, 12.4);
    this.camera.lookAt(0, 1.4, -8);
    this.emitHud();
  }

  pause(): void {
    if (this.status === "running") this.status = "paused";
    else if (this.status === "paused") { this.status = "running"; this.clock.getDelta(); }
    this.emitHud();
  }

  moveLane(direction: -1 | 1): void {
    if (this.status !== "running") return;
    const next = THREE.MathUtils.clamp(this.lane + direction, 0, 2);
    if (next === this.lane) return;
    this.lane = next;
    this.laneTarget = LANES[next];
    this.audio.play("lane");
  }

  jump(): void {
    if (this.status !== "running") return;
    if (this.action === "jump" || this.action === "jetpack") return;
    if (this.action === "slide") this.actionTimer = 0;
    this.action = "jump";
    this.actionTimer = 0;
    this.verticalVelocity = this.activePowerUps.sneakers ? 15.5 : 11.6;
    this.audio.play("jump");
  }

  fastDrop(): void {
    if (this.status !== "running") return;
    if (this.action === "jump") this.verticalVelocity = -20;
    else this.slide();
  }

  slide(): void {
    if (this.status !== "running") return;
    if (this.action === "jump" || this.action === "jetpack") { this.verticalVelocity = -19; return; }
    this.action = "slide";
    this.actionTimer = 0;
    this.audio.play("slide");
  }

  activateHoverboard(): void {
    if (this.status !== "running" || this.hoverboard) return;
    this.hoverboard = true;
    this.shield = true;
    this.hoverboardGroup.visible = true;
    this.audio.play("shield");
    this.emitHud();
  }

  cycleSkin(): void {
    this.skinIndex = (this.skinIndex + 1) % this.skins.length;
    const hoodie = this.player.torso.children[0] as THREE.Mesh;
    (hoodie.material as THREE.MeshStandardMaterial).color.set(this.skins[this.skinIndex]);
  }

  cycleBoard(): void {
    const board = this.hoverboardGroup.children[0];
    if (!(board instanceof THREE.Mesh)) return;
    const colors = ["#20c9e8", "#ffbd45", "#bb75ff"];
    const material = board.material;
    if (material instanceof THREE.MeshStandardMaterial) {
      const current = colors.findIndex((color) => material.color.equals(new THREE.Color(color)));
      material.color.set(colors[(current + 1 + colors.length) % colors.length]);
    }
  }

  private acquireCoin(): Coin | null {
    return this.coins.find((coin) => !coin.active) ?? null;
  }

  private spawnCoin(lane: number, z: number, height = 1.15): void {
    const coin = this.acquireCoin();
    if (!coin) return;
    coin.active = true; coin.collected = false; coin.lane = lane; coin.z = z;
    coin.root.position.set(LANES[lane], height, z); coin.root.visible = true;
  }

  private spawnCoinArc(lane: number, z: number): void {
    for (let i = 0; i < 7; i += 1) {
      const height = 1.15 + Math.sin((i / 6) * Math.PI) * 1.45;
      this.spawnCoin(lane, z - i * 1.35, height);
    }
  }

  private spawnObstacle(lane: number, z: number, kind: ObstacleKind): void {
    const obstacle = this.obstacles.find((item) => !item.active);
    if (!obstacle) return;
    obstacle.active = true; obstacle.lane = lane; obstacle.z = z; obstacle.kind = kind; obstacle.warningAt = 0;
    obstacle.root.position.set(LANES[lane], 0, z); obstacle.root.visible = true;
    const parts = obstacle.root.userData as { train: THREE.Group; low: THREE.Group; high: THREE.Group };
    parts.train.visible = kind === "train";
    parts.low.visible = kind === "barrier";
    parts.high.visible = kind === "overhead";
    if (kind === "train" && Math.random() > 0.55) this.audio.play("warning");
  }

  private spawnPowerUp(lane: number, z: number): void {
    const types: RunnerPowerUp[] = ["jetpack", "sneakers", "magnet", "multiplier"];
    const type = types[Math.floor(Math.random() * types.length)];
    const group = this.powerupMeshes.get(type);
    if (!group || (group.userData as { active?: boolean }).active) return;
    group.userData = { type, lane, z, active: true };
    group.position.set(LANES[lane], 1.65, z);
    group.visible = true;
  }

  private scheduleWorld(): void {
    const difficulty = Math.min(1, this.distance / 4500);
    const lane = Math.floor(Math.random() * 3);
    const z = -95;
    const roll = Math.random();
    if (roll < 0.34) {
      this.spawnObstacle(lane, z, "train");
      this.spawnCoinArc((lane + 1) % 3, z - 3);
    } else if (roll < 0.68) {
      this.spawnObstacle(lane, z, roll < 0.5 ? "barrier" : "overhead");
      if (Math.random() > 0.3) this.spawnCoinArc(lane, z - 8);
    } else {
      this.spawnCoinArc(lane, z);
    }
    if (Math.random() < 0.12 + difficulty * 0.13) this.spawnPowerUp((lane + 2) % 3, z - 12);
    if (Math.random() < 0.12 + difficulty * 0.12) this.spawnObstacle((lane + 2) % 3, z - 20, "train");
  }

  private getParticleMaterial(color: string): THREE.MeshBasicMaterial {
    let material = this.particleMaterials.get(color);
    if (!material) {
      material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 });
      this.particleMaterials.set(color, material);
    }
    return material;
  }

  private spawnParticle(position: THREE.Vector3, color = "#e8a86e", count = 5): void {
    for (let i = 0; i < count; i += 1) {
      const particle = this.particles.find((item) => item.life <= 0);
      if (!particle) return;
      particle.life = particle.maxLife = 0.35 + Math.random() * 0.45;
      particle.mesh.material = this.getParticleMaterial(color);
      particle.mesh.position.copy(position);
      particle.velocity.set((Math.random() - 0.5) * 2, Math.random() * 2.2, Math.random() * 1.2);
      particle.mesh.visible = true;
    }
  }

  private collectCoin(coin: Coin): void {
    coin.active = false; coin.root.visible = false; coin.collected = true;
    this.coinsCollected += 1; this.score += 100 * (this.activePowerUps.multiplier ? 2 : 1);
    this.audio.collectCoin();
    this.spawnParticle(coin.root.position, "#ffdb62", 8);
  }

  private activatePower(type: RunnerPowerUp): void {
    this.activePowerUps[type] = POWER_DURATION;
    if (type === "jetpack") { this.action = "jetpack"; this.vertical = 5.4; this.verticalVelocity = 0; }
    this.audio.play("power");
    this.spawnParticle(this.player.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), "#70eaff", 18);
  }

  private hitObstacle(obstacle: Obstacle): void {
    obstacle.active = false; obstacle.root.visible = false;
    if (this.shield) {
      this.shield = false; this.hoverboard = false; this.hoverboardGroup.visible = false;
      this.audio.play("shield");
      this.spawnParticle(this.player.root.position.clone().add(new THREE.Vector3(0, 1, 0)), "#49dfff", 22);
      return;
    }
    if (this.status !== "running") return;
    this.audio.play("crash");
    this.audio.resetCombo();
    this.stumble = 1.8;
    if (this.stumble > 0 && this.action !== "fall") {
      this.action = "fall";
      this.actionTimer = 0;
      this.status = "crashed";
      const finalScore = Math.floor(this.score + this.distance * 1.7) * (this.activePowerUps.multiplier ? 2 : 1);
      this.options.onCrash(finalScore, this.coinsCollected);
      this.emitHud();
    }
  }

  private updateCharacter(delta: number, now: number): void {
    this.laneX = THREE.MathUtils.damp(this.laneX, this.laneTarget, 11, delta);
    const running = this.status === "running";
    const phase = now * (7.5 + this.speed * 0.22);
    this.player.root.position.x = this.laneX;
    this.player.root.position.y = this.vertical + 0.35;
    this.player.root.rotation.z = THREE.MathUtils.damp(this.player.root.rotation.z, (this.laneTarget - this.laneX) * -0.09, 8, delta);
    this.player.torso.rotation.x = this.action === "run" ? -0.12 : this.action === "slide" ? 0.75 : this.action === "fall" ? 1.05 : -0.22;
    this.player.head.rotation.x = Math.sin(phase * 0.5) * 0.045;
    const sprint = running && this.action === "run";
    const swing = sprint ? Math.sin(phase) * 0.72 : running ? 0 : Math.sin(now * 1.35) * 0.12;
    this.player.leftArm.upper.rotation.x = swing;
    this.player.rightArm.upper.rotation.x = -swing;
    this.player.leftArm.lower.rotation.x = -0.3 - Math.max(0, swing) * 0.4;
    this.player.rightArm.lower.rotation.x = -0.3 - Math.max(0, -swing) * 0.4;
    if (!running && this.action === "run") this.player.torso.rotation.z = Math.sin(now * 0.7) * 0.025;
    this.player.leftLeg.upper.rotation.x = sprint ? Math.sin(phase + Math.PI) * 0.9 : 0;
    this.player.rightLeg.upper.rotation.x = sprint ? Math.sin(phase) * 0.9 : 0;
    this.player.leftLeg.lower.rotation.x = sprint ? Math.max(0, Math.sin(phase + Math.PI)) * -1.2 : 0;
    this.player.rightLeg.lower.rotation.x = sprint ? Math.max(0, Math.sin(phase)) * -1.2 : 0;
    if (this.action === "slide") {
      this.player.root.scale.y = 0.55;
      this.player.leftLeg.upper.rotation.x = -1.1; this.player.rightLeg.upper.rotation.x = -1.1;
      this.player.leftArm.upper.rotation.x = 1.2; this.player.rightArm.upper.rotation.x = 1.2;
    } else {
      this.player.root.scale.y = THREE.MathUtils.damp(this.player.root.scale.y, 1, 12, delta);
    }
    if (this.action === "fall") {
      this.player.root.rotation.z = THREE.MathUtils.damp(this.player.root.rotation.z, 1.2, 3, delta);
      this.player.root.rotation.x = THREE.MathUtils.damp(this.player.root.rotation.x, 0.8, 3, delta);
    }
    this.hoverboardGroup.position.y = 0.18 + Math.sin(phase * 0.65) * 0.06;
    this.inspector.root.position.x = THREE.MathUtils.damp(this.inspector.root.position.x, this.laneX * 0.55 - 0.8, 1.6, delta);
    this.inspector.root.position.z = 7.2 + Math.sin(now * 3) * 0.12 - Math.min(1.1, this.stumble * 0.7);
    this.inspector.leftLeg.upper.rotation.x = Math.sin(phase * 0.8) * 0.5;
    this.inspector.rightLeg.upper.rotation.x = -Math.sin(phase * 0.8) * 0.5;
    this.dog.position.x = this.inspector.root.position.x + 1;
    this.dog.position.z = this.inspector.root.position.z + 0.6;
    this.dog.rotation.y = Math.sin(now * 2) * 0.08;
    this.dogLegs.forEach((leg, index) => {
      leg.rotation.x = Math.sin(phase * 1.5 + (index % 2) * Math.PI) * 0.38;
    });
    if (this.action === "jump" || this.action === "jetpack") {
      this.player.leftLeg.upper.rotation.x = -0.62;
      this.player.rightLeg.upper.rotation.x = -0.62;
      this.player.leftLeg.lower.rotation.x = -1.05;
      this.player.rightLeg.lower.rotation.x = -1.05;
      this.player.leftArm.upper.rotation.x = 0.55;
      this.player.rightArm.upper.rotation.x = 0.55;
      this.verticalVelocity -= (this.action === "jetpack" ? 0.1 : 28) * delta;
      this.vertical += this.verticalVelocity * delta;
      if (this.action === "jump" && this.vertical <= 0) {
        this.vertical = 0; this.verticalVelocity = 0; this.action = "run";
        this.player.root.scale.y = 0.78;
        this.spawnParticle(this.player.root.position.clone().add(new THREE.Vector3(0, 0.1, 0)), "#d5b38c", 12);
      }
      if (this.action === "jetpack") this.vertical = 5.3 + Math.sin(now * 3) * 0.15;
    }
    if (this.action === "slide" && (this.actionTimer += delta) > 0.82) this.action = "run";
    if (this.action === "fall") this.player.root.scale.y = THREE.MathUtils.damp(this.player.root.scale.y, 0.72, 3, delta);
    if (this.stumble > 0) this.stumble = Math.max(0, this.stumble - delta);
  }

  private updateWorld(delta: number, now: number): void {
    const distanceStep = this.speed * delta;
    for (const sleeper of this.sleepers) {
      sleeper.position.z += distanceStep;
      if (sleeper.position.z > 17) sleeper.position.z -= 130;
    }
    for (const obstacle of this.obstacles) {
      if (!obstacle.active) continue;
      obstacle.z += distanceStep;
      obstacle.root.position.z = obstacle.z;
      if (obstacle.z > 12) { obstacle.active = false; obstacle.root.visible = false; }
      const dz = Math.abs(obstacle.z - 3.2);
      if (obstacle.warningAt > 0) obstacle.warningAt = Math.max(0, obstacle.warningAt - delta);
      const lateralDistance = Math.abs(this.laneX - LANES[obstacle.lane]);
      if (dz < 2.1 && lateralDistance >= 1.55 && lateralDistance < 2.35 && obstacle.warningAt === 0) {
        obstacle.warningAt = 1.35;
        this.stumble = Math.max(this.stumble, 1.35);
      }
      const collisionWindow = obstacle.kind === "train" ? 6.8 : 1.2;
      if (dz < collisionWindow && lateralDistance < 1.55) {
        const safe = this.action === "jetpack" ||
          (obstacle.kind === "barrier" && (this.action === "jump" || this.vertical > 1.9)) ||
          (obstacle.kind === "overhead" && this.action === "slide");
        if (!safe) this.hitObstacle(obstacle);
      }
    }
    for (const coin of this.coins) {
      if (!coin.active) continue;
      coin.z += distanceStep;
      coin.root.position.z = coin.z;
      coin.root.rotation.y += delta * 2.4;
      coin.root.position.y += Math.sin(now * 4 + coin.phase) * delta * 0.12;
      const magnet = Boolean(this.activePowerUps.magnet);
      const sameLane = coin.lane === this.lane || magnet;
      const close = Math.abs(coin.z - 3.2) < (magnet ? 18 : 1.35);
      if (magnet && sameLane && close) {
        this.tempVector.copy(this.player.root.position).add(new THREE.Vector3(0, 1.3, 3.2));
        coin.root.position.lerp(this.tempVector, Math.min(1, delta * 7));
      }
      if (sameLane && Math.abs(coin.z - 3.2) < 1.15 && Math.abs(coin.root.position.y - (this.vertical + 1.2)) < (this.action === "jetpack" ? 5 : 2.2)) this.collectCoin(coin);
      if (coin.z > 10) { coin.active = false; coin.root.visible = false; }
    }
    const litCoins = this.coins
      .filter((coin) => coin.active)
      .sort((a, b) => Math.abs(a.z - 3.2) - Math.abs(b.z - 3.2))
      .slice(0, this.coinLights.length);
    this.coinLights.forEach((light, index) => {
      const coin = litCoins[index];
      light.intensity = coin ? 0.95 : 0;
      if (coin) light.position.copy(coin.root.position);
    });
    for (const group of this.powerupMeshes.values()) {
      const data = group.userData as { active?: boolean; z?: number; lane?: number; type?: RunnerPowerUp };
      if (!data.active || data.z === undefined || data.lane === undefined) continue;
      data.z += distanceStep; group.position.z = data.z; group.rotation.y += delta * 1.8;
      if (data.z > 12) { data.active = false; group.visible = false; continue; }
      if (Math.abs(data.z - 3.2) < 1.1 && data.lane === this.lane) {
        data.active = false; group.visible = false;
        if (data.type) this.activatePower(data.type);
      }
    }
    for (const particle of this.particles) {
      if (particle.life <= 0) continue;
      particle.life -= delta;
      particle.mesh.position.addScaledVector(particle.velocity, delta);
      particle.velocity.y -= 2.5 * delta;
      (particle.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, particle.life / particle.maxLife);
      if (particle.life <= 0) particle.mesh.visible = false;
    }
  }

  private updateCamera(delta: number): void {
    const targetX = this.laneX * 0.16;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetX, 3, delta);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 6.1 + this.vertical * 0.13, 3, delta);
    this.camera.lookAt(this.laneX * 0.08, 1.4 + this.vertical * 0.16, -8);
  }

  private emitHud(): void {
    const multiplier = this.activePowerUps.multiplier ? 2 : 1;
    this.options.onHud({
      status: this.status,
      score: Math.floor(this.score + this.distance * 1.7) * multiplier,
      coins: this.coinsCollected,
      distance: Math.floor(this.distance),
      speed: Math.round(this.speed * 3.6),
      multiplier,
      powerUps: { ...this.activePowerUps },
      hoverboard: this.hoverboard,
      highScore: Math.floor(this.score + this.distance * 1.7),
    });
  }

  private loop = (): void => {
    if (this.disposed) return;
    const delta = Math.min(this.clock.getDelta(), 0.04);
    const now = this.clock.elapsedTime;
    if (this.status === "running") {
      this.distance += this.speed * delta * 0.7;
      this.speed = Math.min(36, 18 + this.distance * 0.0015);
      this.spawnTimer += delta;
      const interval = Math.max(0.62, 1.28 - this.distance * 0.00009);
      if (this.spawnTimer >= interval) { this.spawnTimer = 0; this.scheduleWorld(); }
      for (const [key, value] of Object.entries(this.activePowerUps) as [RunnerPowerUp, number][]) {
        const next = Math.max(0, value - delta);
        if (next === 0) {
          delete this.activePowerUps[key];
          if (key === "jetpack" && this.action === "jetpack") {
            this.action = "jump";
            this.verticalVelocity = -7;
          }
        } else this.activePowerUps[key] = next;
      }
      this.updateCharacter(delta, now);
      this.updateWorld(delta, now);
      this.audio.footstep(now * 1000, this.speed);
      this.hudTimer += delta;
      if (this.hudTimer > 0.1) { this.hudTimer = 0; this.emitHud(); }
    } else {
      this.updateCharacter(delta, now);
      this.player.root.rotation.y = Math.sin(now * 0.55) * 0.06;
      this.coins.forEach((coin) => { if (coin.active) coin.root.rotation.y += delta * 1.6; });
      this.inspector.root.rotation.y = Math.sin(now * 0.45) * 0.08;
    }
    this.updateCamera(delta);
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.loop);
  };

  private resize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  };

  getAudio(): RunnerAudio {
    return this.audio;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.audio.dispose();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        geometries.add(object.geometry);
        const attached = Array.isArray(object.material) ? object.material : [object.material];
        attached.forEach((material) => {
          materials.add(material);
          for (const value of Object.values(material)) {
            if (value instanceof THREE.Texture) textures.add(value);
          }
        });
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    textures.forEach((texture) => texture.dispose());
    this.particleMaterials.forEach((material) => material.dispose());
    this.particleMaterials.clear();
    this.renderer.dispose();
  }
}
