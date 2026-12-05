import * as THREE from "three";
import { RunnerAudio } from "./audio";
import {
  createCharacter, createCoin, createObstacle, createPowerup, createSkyDome,
  createTrackSegment, createTrainCar, type CharacterRig,
} from "./models";
import { createRunnerMaterials, disposeRunnerMaterials, type RunnerMaterials } from "./textures";

export type RunnerPowerUp = "magnet" | "jetpack" | "sneakers";
export type RunnerStatus = "ready" | "running" | "paused" | "crashed";
export interface RunnerHudState {
  status: RunnerStatus;
  score: number;
  coins: number;
  distance: number;
  speed: number;
  multiplier: number;
  powerUps: Partial<Record<RunnerPowerUp, number>>;
  hoverboards: number;
  hoverboardActive: boolean;
  highScore: number;
}
export interface RunnerEngineOptions {
  onHud: (state: RunnerHudState) => void;
  onCrash: (score: number, coins: number) => void;
  onStart: () => void;
}
type PoolItem = {
  root: THREE.Group;
  active: boolean;
  lane: number;
  z: number;
  kind?: "barrier" | "overhead" | "train";
  value?: number;
  phase: number;
};

const LANES = [-3.1, 0, 3.1] as const;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export class SubwayRunnerEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(62, 1, .1, 420);
  private readonly clock = new THREE.Clock();
  private readonly materials: RunnerMaterials;
  private readonly audio = new RunnerAudio();
  private readonly options: RunnerEngineOptions;
  private readonly world = new THREE.Group();
  private readonly player: CharacterRig;
  private readonly tracks: THREE.Group[] = [];
  private readonly coins: PoolItem[] = [];
  private readonly obstacles: PoolItem[] = [];
  private readonly powerups: PoolItem[] = [];
  private readonly scenery = new THREE.Group();
  private readonly coinGroup = new THREE.Group();
  private readonly obstacleGroup = new THREE.Group();
  private readonly powerGroup = new THREE.Group();
  private readonly trainGroup = new THREE.Group();
  private readonly trains: PoolItem[] = [];
  private ridingTrain: PoolItem | null = null;
  private readonly dust: THREE.Points;
  private readonly hoverboard: THREE.Group;
  private readonly powerTimes: Partial<Record<RunnerPowerUp, number>> = {};
  private readonly boardMaterial: THREE.MeshPhysicalMaterial;
  private raf = 0;
  private disposed = false;
  private status: RunnerStatus = "ready";
  private action: "run" | "jump" | "slide" | "jetpack" | "fall" | "roof" = "run";
  private laneTarget = 1;
  private laneX = 0;
  private vertical = 0;
  private verticalVelocity = 0;
  private actionTimer = 0;
  private distance = 0;
  private collected = 0;
  private speed = 18;
  private spawnTimer = 0;
  private hudTimer = 0;
  private stumble = 0;
  private cameraShake = 0;
  private hoverboardActive = false;
  private hoverboards = 3;
  private muted = false;
  private skinIndex = 0;
  private boardIndex = 0;
  private readonly vector = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, options: RunnerEngineOptions) {
    this.options = options;
    this.materials = createRunnerMaterials();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.scene.background = new THREE.Color("#d99a73");
    this.scene.fog = new THREE.FogExp2("#c68e75", .009);
    this.camera.position.set(0, 5.6, 10.5);
    this.camera.lookAt(0, 1.3, -8);

    this.scene.add(createSkyDome());
    this.scene.add(new THREE.HemisphereLight("#b9d7ef", "#765344", 2.1));
    const sun = new THREE.DirectionalLight("#ffe0b3", 4.1);
    sun.position.set(-24, 38, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.camera.left = -24; sun.shadow.camera.right = 24;
    sun.shadow.camera.top = 28; sun.shadow.camera.bottom = -18;
    sun.shadow.bias = -.00018; sun.shadow.normalBias = .025;
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight("#7ca6d2", 1.1);
    rim.position.set(18, 12, -24);
    this.scene.add(rim);

    this.scene.add(this.world);
    this.world.add(this.scenery, this.coinGroup, this.obstacleGroup, this.powerGroup, this.trainGroup);
    this.buildWorld();
    this.player = createCharacter(this.materials);
    this.player.root.position.set(0, 0, 3.2);
    this.world.add(this.player.root);

    this.hoverboard = new THREE.Group();
    this.boardMaterial = new THREE.MeshPhysicalMaterial({
      color: "#16c7db", metalness: .72, roughness: .2, clearcoat: 1,
      emissive: "#087c9b", emissiveIntensity: .4,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(.78, .13, 1.65), this.boardMaterial);
    deck.position.y = -.13; this.hoverboard.add(deck);
    for (const side of [-1, 1]) {
      const glow = new THREE.Mesh(new THREE.BoxGeometry(.08, .07, 1.4), new THREE.MeshBasicMaterial({ color: "#70f4ff", toneMapped: false }));
      glow.position.set(side * .34, -.1, 0); this.hoverboard.add(glow);
    }
    this.player.root.add(this.hoverboard);

    for (let i = 0; i < 64; i += 1) {
      const root = createCoin(this.materials);
      root.visible = false; this.coinGroup.add(root);
      this.coins.push({ root, active: false, lane: 1, z: -80, phase: i * .4 });
    }
    for (let i = 0; i < 15; i += 1) {
      const kind = i % 2 ? "barrier" : "overhead";
      const root = createObstacle(this.materials, kind);
      root.visible = false; this.obstacleGroup.add(root);
      this.obstacles.push({ root, active: false, lane: 1, z: -90, kind, phase: i });
    }
    for (let i = 0; i < 4; i += 1) {
      const root = createTrainCar(this.materials, 15);
      root.visible = false; this.trainGroup.add(root);
      this.trains.push({ root, active: false, lane: 1, z: -130, phase: i, kind: "train" });
    }
    for (let i = 0; i < 8; i += 1) {
      const root = createPowerup(this.materials, ["#32d7ff", "#f5b93c", "#78ee9d"][i % 3]);
      root.visible = false; this.powerGroup.add(root);
      this.powerups.push({ root, active: false, lane: i % 3, z: -100, phase: i, value: i % 3 });
    }

    const positions = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i += 1) {
      positions[i * 3] = (Math.random() - .5) * 34;
      positions[i * 3 + 1] = Math.random() * 12 + .5;
      positions[i * 3 + 2] = -Math.random() * 95;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const dustMaterial = new THREE.PointsMaterial({ color: "#ffd8ad", size: .055, transparent: true, opacity: .52, depthWrite: false });
    this.dust = new THREE.Points(dustGeometry, dustMaterial);
    this.scene.add(this.dust);

    this.resize();
    window.addEventListener("resize", this.resize, { passive: true });
    this.raf = requestAnimationFrame(this.loop);
    this.emitHud();
  }

  private buildWorld(): void {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 260), this.materials.asphalt);
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.48, -75);
    ground.receiveShadow = true; this.scenery.add(ground);

    for (let i = 0; i < 4; i += 1) {
      const track = createTrackSegment(this.materials, 38);
      track.position.z = -i * 38 + 15;
      this.scenery.add(track); this.tracks.push(track);
    }
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(.65, 5.2, 180), this.materials.brick);
      wall.position.set(side * 7.6, 1.8, -68); wall.receiveShadow = true; this.scenery.add(wall);
      for (let i = 0; i < 14; i += 1) {
        const mural = new THREE.Group();
        const backing = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshBasicMaterial({ color: ["#d65d42", "#4aa7a3", "#d6a34e", "#8e6db1"][i % 4], transparent: true, opacity: .72, side: THREE.DoubleSide }));
        mural.add(backing);
        const stripe = new THREE.Mesh(new THREE.TorusGeometry(.42, .045, 6, 18), new THREE.MeshBasicMaterial({ color: "#f5d39c" }));
        stripe.position.z = .02; mural.add(stripe);
        mural.position.set(side * 7.25, .5 + (i % 3) * .62, -145 + i * 11);
        mural.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
        this.scenery.add(mural);
      }
      for (let i = 0; i < 16; i += 1) {
        const building = new THREE.Group();
        const height = 8 + (i % 5) * 2.7;
        const facade = new THREE.Mesh(new THREE.BoxGeometry(4.5, height, 5.8), this.materials.concrete);
        facade.position.y = height / 2 - 1; building.add(facade);
        const windows = new THREE.Mesh(new THREE.BoxGeometry(4.54, height * .58, 5.84), new THREE.MeshBasicMaterial({ color: i % 3 ? "#d6a66c" : "#91b8c8", wireframe: true, transparent: true, opacity: .22 }));
        windows.position.y = height * .48 - 1; building.add(windows);
        building.position.set(side * (12 + (i % 3) * 4), 0, -165 + i * 12);
        this.scenery.add(building);
      }
    }

    for (let i = 0; i < 8; i += 1) {
      const gantry = new THREE.Group();
      const z = -12 - i * 23;
      for (const x of [-7.1, 7.1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(.22, 7.2, .22), this.materials.rail);
        pillar.position.set(x, 3.6, z); gantry.add(pillar);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(14.3, .24, .24), this.materials.rail);
      beam.position.set(0, 7.1, z); gantry.add(beam);
      for (let x = -6.5; x < 7; x += 1.1) {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(.055, 1.05, .055), this.materials.rail);
        brace.position.set(x, 6.55, z); brace.rotation.z = x % 2 ? .7 : -.7; gantry.add(brace);
      }
      this.scenery.add(gantry);
    }

    for (let i = 0; i < 3; i += 1) {
      const train = createTrainCar(this.materials, 16);
      train.position.set(LANES[i] * 1.9, 0, -58 - i * 42);
      this.scenery.add(train);
    }
  }

  start(): void {
    if (this.disposed || this.status === "running") return;
    this.audio.unlock();
    this.audio.play("start");
    this.status = "running";
    this.options.onStart();
    this.emitHud();
  }

  pause(): void {
    if (this.status === "running") this.status = "paused";
    else if (this.status === "paused") this.status = "running";
    this.emitHud();
  }

  restart(): void {
    this.status = "ready";
    this.laneTarget = 1; this.laneX = 0; this.vertical = 0; this.verticalVelocity = 0;
    this.action = "run"; this.distance = 0; this.collected = 0; this.speed = 18;
    this.spawnTimer = 0; this.actionTimer = 0; this.stumble = 0;
    this.hoverboardActive = false; this.hoverboards = 3; this.ridingTrain = null;
    for (const key of Object.keys(this.powerTimes) as RunnerPowerUp[]) delete this.powerTimes[key];
    for (const item of [...this.coins, ...this.obstacles, ...this.powerups, ...this.trains]) {
      item.active = false; item.root.visible = false;
    }
    this.player.root.position.set(0, 0, 3.2);
    this.player.root.rotation.set(0, 0, 0);
    this.player.root.scale.set(1, 1, 1);
    this.emitHud();
  }

  moveLane(direction: -1 | 1): void {
    if (this.status !== "running") return;
    this.laneTarget = clamp(this.laneTarget + direction, 0, 2);
    this.audio.play("lane");
  }

  jump(): void {
    if (this.status !== "running" || this.action === "jump" || this.action === "jetpack") return;
    if (this.action === "roof") this.ridingTrain = null;
    this.action = "jump"; this.verticalVelocity = this.powerTimes.sneakers ? 17 : 13.2;
    this.audio.play("jump");
  }

  fastDrop(): void {
    if (this.status !== "running") return;
    if (this.action === "jump" || this.action === "jetpack") {
      this.verticalVelocity = -25; this.audio.play("whoosh"); return;
    }
    if (this.action === "roof") { this.ridingTrain = null; this.vertical = 0; }
    this.action = "slide"; this.actionTimer = 0; this.audio.play("slide");
  }

  activateHoverboard(): void {
    if (this.status !== "running" || this.hoverboardActive || this.hoverboards <= 0) return;
    this.hoverboards -= 1; this.hoverboardActive = true;
    this.audio.play("shield"); this.emitHud();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    return this.muted;
  }

  cycleSkin(): void {
    this.skinIndex = (this.skinIndex + 1) % 3;
    const colors = ["#e45d36", "#278dc4", "#9c65c9"];
    for (const child of this.player.torso.children.slice(0, 2)) {
      const mesh = child as THREE.Mesh;
      if (mesh.material instanceof THREE.Material && "color" in mesh.material) {
        (mesh.material as THREE.MeshStandardMaterial).color.set(colors[this.skinIndex]);
      }
    }
  }

  cycleBoard(): void {
    this.boardIndex = (this.boardIndex + 1) % 3;
    const colors = ["#16c7db", "#a56bff", "#f2b83d"];
    this.boardMaterial.color.set(colors[this.boardIndex]);
    this.boardMaterial.emissive.set(colors[this.boardIndex]);
  }

  private activatePowerup(item: PoolItem): void {
    const type: RunnerPowerUp = item.value === 0 ? "magnet" : item.value === 1 ? "jetpack" : "sneakers";
    this.powerTimes[type] = type === "jetpack" ? 7 : 10;
    if (type === "jetpack") { this.action = "jetpack"; this.verticalVelocity = 0; }
    this.audio.play("power");
    item.active = false; item.root.visible = false;
  }

  private spawnWorld(): void {
    const lane = Math.floor(Math.random() * 3);
    if (Math.random() < .16) {
      const train = this.trains.find((item) => !item.active);
      if (train) {
        train.active = true; train.lane = lane; train.z = -130;
        train.root.position.set(LANES[lane], 0, train.z); train.root.visible = true;
      }
    } else {
      const obstacle = this.obstacles.find((item) => !item.active);
      if (obstacle) {
        obstacle.active = true; obstacle.lane = lane; obstacle.z = -112;
        obstacle.root.position.set(LANES[lane], 0, obstacle.z); obstacle.root.visible = true;
      }
    }

    const coinLane = Math.random() > .55 ? lane : Math.floor(Math.random() * 3);
    const count = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i += 1) {
      const coin = this.coins.find((item) => !item.active);
      if (!coin) break;
      coin.active = true; coin.lane = coinLane; coin.z = -110 - i * 2.25;
      coin.root.position.set(LANES[coinLane], 1.2 + (i % 3 === 1 ? .5 : 0), coin.z);
      coin.root.visible = true;
    }

    if (Math.random() < .19) {
      const power = this.powerups.find((item) => !item.active);
      if (power) {
        power.active = true; power.lane = Math.floor(Math.random() * 3); power.z = -124;
        power.value = Math.floor(Math.random() * 3);
        power.root.position.set(LANES[power.lane], 1.5, power.z); power.root.visible = true;
      }
    }
  }

  private updateCharacter(delta: number, now: number): void {
    const phase = now * (8 + this.speed * .18);
    const running = this.status === "running" && (this.action === "run" || this.action === "roof");
    this.laneX = THREE.MathUtils.damp(this.laneX, LANES[this.laneTarget], 13, delta);
    this.player.root.position.x = this.laneX;
    this.player.root.position.y = this.vertical;
    this.player.root.rotation.z = THREE.MathUtils.damp(this.player.root.rotation.z, (LANES[this.laneTarget] - this.laneX) * -.075, 9, delta);
    if (this.action === "roof") this.vertical = 3.35;
    if (running) {
      this.player.leftLeg.rotation.x = Math.sin(phase) * .8;
      this.player.rightLeg.rotation.x = -Math.sin(phase) * .8;
      this.player.leftShin.rotation.x = Math.max(0, -Math.sin(phase)) * .8;
      this.player.rightShin.rotation.x = Math.max(0, Math.sin(phase)) * .8;
      this.player.leftArm.rotation.x = -Math.sin(phase) * .68;
      this.player.rightArm.rotation.x = Math.sin(phase) * .68;
      this.player.torso.rotation.x = Math.sin(phase * 2) * .035;
      this.player.root.position.y = this.vertical + Math.abs(Math.sin(phase * 2)) * .045;
    }
    if (this.action === "jump" || this.action === "jetpack") {
      this.verticalVelocity -= (this.action === "jetpack" ? 0 : 27) * delta;
      this.vertical = Math.max(0, this.vertical + this.verticalVelocity * delta);
      this.player.leftLeg.rotation.x = -.65; this.player.rightLeg.rotation.x = -.65;
      this.player.leftShin.rotation.x = -1.05; this.player.rightShin.rotation.x = -1.05;
      this.player.leftArm.rotation.x = .6; this.player.rightArm.rotation.x = .6;
      if (this.action === "jetpack") this.vertical = 4.8 + Math.sin(now * 3) * .12;
      if (this.action === "jump" && this.vertical <= 0 && this.verticalVelocity < 0) {
        this.vertical = 0; this.verticalVelocity = 0; this.action = "run";
      }
    }
    if (this.action === "slide") {
      this.actionTimer += delta;
      this.player.root.scale.y = THREE.MathUtils.damp(this.player.root.scale.y, .55, 18, delta);
      this.player.torso.rotation.x = 1.05;
      if (this.actionTimer > .78) { this.action = "run"; this.player.root.scale.y = 1; this.player.torso.rotation.x = 0; }
    } else if (this.action !== "fall") {
      this.player.root.scale.y = THREE.MathUtils.damp(this.player.root.scale.y, 1, 12, delta);
    }
    this.player.shadow.position.y = .018 - this.vertical;
    this.player.shadow.scale.setScalar(clamp(1 - this.vertical * .085, .35, 1));
    (this.player.shadow.material as THREE.MeshBasicMaterial).opacity = clamp(.34 - this.vertical * .045, .07, .34);
    this.hoverboard.visible = this.hoverboardActive;
    this.hoverboard.position.y = -.13 + Math.sin(now * 8) * .035;
    if (this.stumble > 0) {
      this.stumble = Math.max(0, this.stumble - delta);
      this.player.root.rotation.x = Math.sin(now * 34) * .08;
    } else this.player.root.rotation.x = THREE.MathUtils.damp(this.player.root.rotation.x, 0, 10, delta);
  }

  private hitObstacle(item: PoolItem): void {
    if (this.hoverboardActive) {
      this.hoverboardActive = false; this.cameraShake = .32; this.audio.play("shield");
      item.active = false; item.root.visible = false; return;
    }
    if (this.status !== "running") return;
    this.status = "crashed"; this.action = "fall"; this.cameraShake = .55;
    this.audio.resetCombo(); this.audio.play("crash");
    this.options.onCrash(this.currentScore(), this.collected);
    this.emitHud();
  }

  private updateWorld(delta: number, now: number): void {
    const move = this.speed * delta;
    for (const track of this.tracks) {
      track.position.z += move;
      if (track.position.z > 53) track.position.z -= 152;
    }
    for (const train of this.trains) {
      if (!train.active) continue;
      train.z += move; train.root.position.z = train.z;
      if (train.z > 17) {
        train.active = false; train.root.visible = false;
        if (this.ridingTrain === train) { this.ridingTrain = null; this.vertical = 0; this.action = "run"; }
        continue;
      }
      if (this.ridingTrain === train) {
        if (train.lane !== this.laneTarget) { this.ridingTrain = null; this.vertical = 0; this.action = "run"; }
        else this.vertical = 3.35;
      } else if (train.lane === this.laneTarget && train.z > -6.2 && train.z < 10.8) {
        if (this.action === "jump" && this.vertical > 2.45) {
          this.ridingTrain = train; this.action = "roof"; this.vertical = 3.35; this.verticalVelocity = 0;
        } else this.hitObstacle(train);
      }
    }
    for (const item of this.obstacles) {
      if (!item.active) continue;
      item.z += move; item.root.position.z = item.z;
      if (item.z > 9) { item.active = false; item.root.visible = false; continue; }
      if (Math.abs(item.z - 3.2) < 1.3 && item.lane === this.laneTarget) {
        const safe = item.kind === "barrier"
          ? this.vertical > 1.65 || this.action === "jump" || this.action === "jetpack"
          : this.action === "slide";
        if (!safe) this.hitObstacle(item);
      }
    }
    for (const coin of this.coins) {
      if (!coin.active) continue;
      coin.z += move; coin.root.position.z = coin.z; coin.root.rotation.y += delta * 2.5;
      coin.root.position.y = 1.2 + Math.sin(now * 4 + coin.phase) * .12;
      const magnet = Boolean(this.powerTimes.magnet);
      if (magnet && Math.abs(coin.z - 3.2) < 18 && (coin.lane === this.laneTarget || Math.abs(this.laneX - LANES[coin.lane]) < 3.3)) {
        coin.root.position.lerp(this.vector.set(this.laneX, 1.25 + this.vertical, 3.2), Math.min(1, delta * 7));
      }
      if ((coin.lane === this.laneTarget || magnet) && Math.abs(coin.z - 3.2) < 1.2 && Math.abs(coin.root.position.y - (1.2 + this.vertical)) < 2) {
        coin.active = false; coin.root.visible = false; this.collected += 1; this.audio.collectCoin();
      }
      if (coin.z > 9) { coin.active = false; coin.root.visible = false; }
    }
    for (const power of this.powerups) {
      if (!power.active) continue;
      power.z += move; power.root.position.z = power.z; power.root.rotation.y += delta * 1.8;
      if (power.z > 9) { power.active = false; power.root.visible = false; continue; }
      if (power.lane === this.laneTarget && Math.abs(power.z - 3.2) < 1.2) this.activatePowerup(power);
    }
    for (const key of Object.keys(this.powerTimes) as RunnerPowerUp[]) {
      const next = Math.max(0, (this.powerTimes[key] ?? 0) - delta);
      if (next <= 0) {
        delete this.powerTimes[key];
        if (key === "jetpack" && this.action === "jetpack") { this.action = "jump"; this.verticalVelocity = -7; }
      } else this.powerTimes[key] = next;
    }
    const positions = this.dust.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < positions.count; i += 1) {
      const z = positions.getZ(i) + move * .32;
      positions.setZ(i, z > 8 ? -110 : z);
    }
    positions.needsUpdate = true;
  }

  private currentScore(): number {
    return Math.floor((this.distance * 8 + this.collected * 12) * (this.powerTimes.sneakers ? 2 : 1));
  }

  private emitHud(): void {
    this.options.onHud({
      status: this.status, score: this.currentScore(), coins: this.collected,
      distance: Math.floor(this.distance), speed: Math.round(this.speed * 3.6),
      multiplier: this.powerTimes.sneakers ? 2 : 1, powerUps: { ...this.powerTimes },
      hoverboards: this.hoverboards, hoverboardActive: this.hoverboardActive, highScore: this.currentScore(),
    });
  }

  private updateCamera(delta: number): void {
    const speedFactor = clamp((this.speed - 18) / 18, 0, 1);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 62 + speedFactor * 10, 2.4, delta);
    this.camera.updateProjectionMatrix();
    const lift = this.powerTimes.jetpack ? 2.1 : this.vertical * .16;
    const shake = this.cameraShake > 0 ? (Math.random() - .5) * this.cameraShake : 0;
    this.cameraShake = Math.max(0, this.cameraShake - delta * 1.8);
    this.camera.position.lerp(this.vector.set(this.laneX * .18, 5.5 + lift + shake, 10.5), 1 - Math.exp(-5.5 * delta));
    this.camera.lookAt(this.laneX * .12, 1.25 + lift * .4, -9);
  }

  private loop = (): void => {
    if (this.disposed) return;
    const delta = Math.min(this.clock.getDelta(), .035);
    const now = this.clock.elapsedTime;
    if (this.status === "running") {
      this.distance += this.speed * delta * .72;
      this.speed = Math.min(36, 18 + this.distance * .0014);
      this.spawnTimer += delta;
      if (this.spawnTimer > Math.max(.68, 1.35 - this.distance * .00008)) { this.spawnTimer = 0; this.spawnWorld(); }
      this.updateCharacter(delta, now);
      this.updateWorld(delta, now);
      this.audio.footstep(now * 1000, this.speed);
      this.hudTimer += delta;
      if (this.hudTimer >= .1) { this.hudTimer = 0; this.emitHud(); }
    } else {
      this.updateCharacter(delta, now);
      this.player.root.rotation.y = Math.sin(now * .6) * .055;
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  };

  getAudio(): RunnerAudio { return this.audio; }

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
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        geometries.add(object.geometry);
        const attached = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of attached) {
          materials.add(material);
          for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
        }
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    textures.forEach((texture) => texture.dispose());
    disposeRunnerMaterials(this.materials);
    this.renderer.dispose();
  }
}
