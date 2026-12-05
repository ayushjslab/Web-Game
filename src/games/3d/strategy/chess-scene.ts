import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { LastMove, PieceView } from "./chess-engine";

export type ChessTheme = "obsidian" | "neon" | "walnut";
export type CameraPreset = "player" | "top" | "cinematic";

type Palette = { light: string; dark: string; frame: string; accent: string; whitePiece: string; blackPiece: string };
const PALETTES: Record<ChessTheme, Palette> = {
  obsidian: { light: "#b8b5b0", dark: "#292b32", frame: "#17191f", accent: "#d6ae63", whitePiece: "#e6e0d4", blackPiece: "#a77b38" },
  neon: { light: "#c5e8ed", dark: "#182c48", frame: "#10182a", accent: "#56e5ff", whitePiece: "#e9fbff", blackPiece: "#8a72ff" },
  walnut: { light: "#d8c6a5", dark: "#684a35", frame: "#302117", accent: "#c99b61", whitePiece: "#f1e8d5", blackPiece: "#503a2a" },
};

const TILE = 1.12;
const BOARD_SIZE = TILE * 8;

function makeMetal(color: string, metalness: number, roughness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function addLathe(root: THREE.Group, profile: Array<[number, number]>, material: THREE.Material, y = 0): THREE.Mesh {
  const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height));
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(points, 40), material);
  mesh.position.y = y;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

function addCylinder(root: THREE.Group, radiusTop: number, radiusBottom: number, height: number, material: THREE.Material, y: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 32), material);
  mesh.position.y = y;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

function makeKnightHead(root: THREE.Group, material: THREE.Material): void {
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, 0.02);
  shape.lineTo(-0.27, 0.26);
  shape.lineTo(-0.1, 0.54);
  shape.lineTo(-0.12, 0.83);
  shape.lineTo(0.08, 0.69);
  shape.lineTo(0.27, 0.42);
  shape.lineTo(0.18, 0.2);
  shape.lineTo(0.3, 0.12);
  shape.lineTo(0.05, 0.04);
  shape.closePath();
  const head = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.045, bevelThickness: 0.045 }), material);
  head.position.set(0, 0.7, -0.1);
  head.castShadow = true;
  head.receiveShadow = true;
  root.add(head);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), makeMetal("#11131a", 0.2, 0.3));
  eye.position.set(0.13, 1.16, 0.115);
  root.add(eye);
  const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 4), material);
  ear.position.set(-0.12, 1.48, -0.05);
  ear.rotation.z = -0.18;
  root.add(ear);
}

function makePiece(view: PieceView, palette: Palette): THREE.Group {
  const root = new THREE.Group();
  root.userData.square = view.square;
  root.userData.pieceKey = `${view.color}-${view.type}`;
  const color = view.color === "w" ? palette.whitePiece : palette.blackPiece;
  const material = new THREE.MeshPhysicalMaterial({
    color,
    metalness: view.color === "w" ? 0.22 : 0.68,
    roughness: view.color === "w" ? 0.2 : 0.26,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });
  const trim = makeMetal(view.color === "w" ? "#b58d50" : "#d8bd83", 0.88, 0.19);
  const darkDetail = makeMetal(view.color === "w" ? "#8b806e" : "#17191e", 0.48, 0.32);
  addLathe(root, [[0.24, 0.015], [0.32, 0.035], [0.35, 0.085], [0.35, 0.14], [0.31, 0.18], [0.27, 0.21], [0.25, 0.25]], material);
  addLathe(root, [[0.25, 0.22], [0.22, 0.27], [0.19, 0.3], [0.17, 0.34]], trim);
  addLathe(root, [[0.17, 0.31], [0.2, 0.35], [0.2, 0.39], [0.16, 0.42]], material);
  if (view.type === "p") {
    addLathe(root, [[0.15, 0.38], [0.13, 0.48], [0.1, 0.62], [0.13, 0.72], [0.18, 0.78]], material);
    addLathe(root, [[0.13, 0.72], [0.18, 0.78], [0.17, 0.83]], trim);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 32), material);
    orb.position.y = 0.96; orb.castShadow = true; root.add(orb);
  } else if (view.type === "r") {
    addLathe(root, [[0.16, 0.38], [0.19, 0.48], [0.23, 0.62], [0.29, 0.72], [0.3, 0.8]], material);
    addCylinder(root, 0.31, 0.31, 0.12, trim, 0.84);
    addCylinder(root, 0.27, 0.27, 0.07, darkDetail, 0.94);
    for (let i = 0; i < 8; i += 1) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.19, 0.15), material);
      const angle = (i / 8) * Math.PI * 2;
      block.position.set(Math.cos(angle) * 0.23, 1.08, Math.sin(angle) * 0.23);
      block.rotation.y = angle;
      block.castShadow = true; root.add(block);
    }
  } else if (view.type === "n") {
    addLathe(root, [[0.16, 0.38], [0.19, 0.5], [0.22, 0.64], [0.2, 0.77]], material);
    addLathe(root, [[0.19, 0.55], [0.24, 0.6], [0.24, 0.65]], trim);
    makeKnightHead(root, material);
  } else if (view.type === "b") {
    addLathe(root, [[0.15, 0.38], [0.19, 0.5], [0.16, 0.68], [0.21, 0.82], [0.19, 1.02], [0.1, 1.2]], material);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 10, 32), trim);
    collar.rotation.x = Math.PI / 2; collar.position.y = 0.78; root.add(collar);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 24), trim);
    orb.position.y = 1.28; orb.castShadow = true; root.add(orb);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.31, 0.3), darkDetail);
    slit.position.set(0.03, 1.02, 0.01); slit.rotation.z = -0.45; root.add(slit);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 18), trim);
    tip.position.y = 1.43; root.add(tip);
  } else if (view.type === "q") {
    addLathe(root, [[0.16, 0.38], [0.2, 0.52], [0.24, 0.7], [0.31, 0.88], [0.29, 1.05], [0.2, 1.14]], material);
    addCylinder(root, 0.29, 0.25, 0.08, trim, 1.1);
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 8), trim);
      spike.position.set(Math.cos(angle) * 0.25, 1.27, Math.sin(angle) * 0.25);
      spike.castShadow = true; root.add(spike);
    }
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 24), material);
    crown.position.y = 1.28; root.add(crown);
  } else {
    addLathe(root, [[0.16, 0.38], [0.2, 0.54], [0.24, 0.73], [0.31, 0.94], [0.27, 1.12], [0.18, 1.22]], material);
    addCylinder(root, 0.2, 0.24, 0.1, trim, 1.25);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 24), trim);
    orb.position.y = 1.36; root.add(orb);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.42, 0.105), trim);
    stem.position.y = 1.57; root.add(stem);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.095, 0.12), trim);
    cross.position.y = 1.62; root.add(cross);
  }
  return root;
}

function makeLabel(text: string, x: number, z: number, color: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 128; canvas.height = 128;
  const context = canvas.getContext("2d");
  if (context) {
    context.clearRect(0, 0, 128, 128);
    context.fillStyle = color;
    context.font = "bold 48px Arial";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.position.set(x, 0.12, z);
  sprite.scale.set(0.28, 0.28, 1);
  return sprite;
}

export class ChessScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly boardGroup = new THREE.Group();
  private readonly piecesGroup = new THREE.Group();
  private readonly effectsGroup = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly pieceGroups = new Map<string, THREE.Group>();
  private readonly squares = new Map<string, THREE.Mesh>();
  private readonly highlights = new THREE.Group();
  private readonly onSquare: (square: string | null, action: "hover" | "click") => void;
  private animationFrame = 0;
  private readonly pieceMoveFrames = new Map<string, number>();
  private hovered: string | null = null;
  private theme: ChessTheme = "obsidian";
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, onSquare: (square: string | null, action: "hover" | "click") => void) {
    this.onSquare = onSquare;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.scene.background = new THREE.Color("#080b12");
    this.scene.fog = new THREE.FogExp2("#080b12", 0.027);

    this.camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
    this.camera.position.set(9.8, 10.2, 12.8);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI / 2.05;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 23;
    this.controls.target.set(0, 0, 0);
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.5;

    this.scene.add(new THREE.HemisphereLight("#dbe8ff", "#17121a", 2.05));
    const key = new THREE.DirectionalLight("#fff0d5", 3.6);
    key.position.set(-7, 14, 8); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -9; key.shadow.camera.right = 9;
    key.shadow.camera.top = 9; key.shadow.camera.bottom = -9;
    key.shadow.bias = -0.00025;
    this.scene.add(key);
    const rim = new THREE.PointLight("#6f8dff", 75, 28);
    rim.position.set(7, 6, -7); this.scene.add(rim);
    const warm = new THREE.PointLight("#e7a85d", 45, 24);
    warm.position.set(-8, 4, 4); this.scene.add(warm);

    this.scene.add(this.boardGroup, this.piecesGroup, this.effectsGroup, this.highlights);
    this.buildBoard();
    this.resize = this.resize.bind(this);
    window.addEventListener("resize", this.resize);
    this.renderer.domElement.addEventListener("pointermove", this.handlePointerMove);
    this.renderer.domElement.addEventListener("pointerleave", this.handlePointerLeave);
    this.renderer.domElement.addEventListener("click", this.handleClick);
    this.animate();
  }

  private buildBoard(): void {
    const palette = PALETTES[this.theme];
    const base = new THREE.Mesh(new THREE.BoxGeometry(BOARD_SIZE + 0.65, 0.38, BOARD_SIZE + 0.65), makeMetal(palette.frame, 0.72, 0.28));
    base.position.y = -0.24; base.castShadow = true; base.receiveShadow = true; this.boardGroup.add(base);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(BOARD_SIZE + 0.82, 0.08, BOARD_SIZE + 0.82), makeMetal(palette.accent, 0.82, 0.22));
    trim.position.y = -0.43; this.boardGroup.add(trim);
    const felt = new THREE.Mesh(new THREE.BoxGeometry(BOARD_SIZE + 0.45, 0.12, BOARD_SIZE + 0.45), makeMetal("#10141d", 0.15, 0.82));
    felt.position.y = -0.49; this.boardGroup.add(felt);
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const square = `${String.fromCharCode(97 + col)}${8 - row}`;
        const material = makeMetal((row + col) % 2 === 0 ? palette.light : palette.dark, 0.18, 0.42);
        const tile = new THREE.Mesh(new THREE.BoxGeometry(TILE - 0.012, 0.12, TILE - 0.012), material);
        tile.position.set((col - 3.5) * TILE, -0.02, (row - 3.5) * TILE);
        tile.receiveShadow = true; tile.castShadow = true;
        tile.userData.square = square;
        this.boardGroup.add(tile); this.squares.set(square, tile);
      }
    }
    for (let i = 0; i < 8; i += 1) {
      const file = String.fromCharCode(97 + i);
      const rank = String(8 - i);
      const x = (i - 3.5) * TILE;
      const z = (i - 3.5) * TILE;
      this.boardGroup.add(makeLabel(file, x, BOARD_SIZE / 2 + 0.26, palette.accent));
      this.boardGroup.add(makeLabel(file, x, -BOARD_SIZE / 2 - 0.26, palette.accent));
      this.boardGroup.add(makeLabel(rank, -BOARD_SIZE / 2 - 0.26, z, palette.accent));
      this.boardGroup.add(makeLabel(rank, BOARD_SIZE / 2 + 0.26, z, palette.accent));
    }
  }

  private squarePosition(square: string): THREE.Vector3 {
    const col = square.charCodeAt(0) - 97;
    const row = 8 - Number(square[1]);
    return new THREE.Vector3((col - 3.5) * TILE, 0.05, (row - 3.5) * TILE);
  }

  private cancelPieceMove(group: THREE.Group): void {
    const frame = this.pieceMoveFrames.get(group.uuid);
    if (frame !== undefined) cancelAnimationFrame(frame);
    this.pieceMoveFrames.delete(group.uuid);
  }

  setPieces(pieces: PieceView[], lastMove?: LastMove | null): void {
    const desired = new Map<string, PieceView>(pieces.map((piece) => [piece.square, piece]));
    if (lastMove) {
      const moving = this.pieceGroups.get(lastMove.from);
      if (moving) {
        const captured = this.pieceGroups.get(lastMove.to);
        if (captured) {
          this.cancelPieceMove(captured);
          this.piecesGroup.remove(captured);
          this.disposeObject(captured);
          this.pieceGroups.delete(lastMove.to);
        }
        this.pieceGroups.delete(lastMove.from);
        this.pieceGroups.set(lastMove.to, moving);
        moving.userData.square = lastMove.to;
        this.animateMove(moving, this.squarePosition(lastMove.to));
        desired.delete(lastMove.from);
      }
      if (lastMove.captured) this.spawnCaptureEffect(this.squarePosition(lastMove.to));
    }
    for (const [square, group] of this.pieceGroups) {
      if (!desired.has(square)) {
        this.cancelPieceMove(group);
        this.piecesGroup.remove(group);
        this.disposeObject(group);
        this.pieceGroups.delete(square);
      }
    }
    for (const [square, piece] of desired) {
      const existing = this.pieceGroups.get(square);
      const key = `${piece.color}-${piece.type}`;
      if (existing && existing.userData.pieceKey === key) continue;
      if (existing) {
        this.cancelPieceMove(existing);
        this.piecesGroup.remove(existing);
        this.disposeObject(existing);
      }
      const group = makePiece(piece, PALETTES[this.theme]);
      group.position.copy(this.squarePosition(square));
      this.piecesGroup.add(group); this.pieceGroups.set(square, group);
    }
  }

  private animateMove(group: THREE.Group, target: THREE.Vector3): void {
    const from = group.position.clone();
    const start = performance.now();
    const duration = 390;
    const previousFrame = this.pieceMoveFrames.get(group.uuid);
    if (previousFrame !== undefined) cancelAnimationFrame(previousFrame);
    const tick = (now: number) => {
      if (this.disposed) return;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      group.position.set(
        THREE.MathUtils.lerp(from.x, target.x, eased),
        target.y + Math.sin(t * Math.PI) * 0.68,
        THREE.MathUtils.lerp(from.z, target.z, eased),
      );
      if (t < 1) {
        this.pieceMoveFrames.set(group.uuid, requestAnimationFrame(tick));
      } else {
        group.position.copy(target);
        this.pieceMoveFrames.delete(group.uuid);
      }
    };
    this.pieceMoveFrames.set(group.uuid, requestAnimationFrame(tick));
  }

  setHighlights(selected: string | null, legal: string[], checkSquare: string | null, hovered: string | null = null): void {
    for (const child of [...this.highlights.children]) { this.highlights.remove(child); this.disposeObject(child); }
    const addRing = (square: string, color: string, radius: number, opacity: number, tube = 0.045) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, tube, 10, 48),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false }),
      );
      const p = this.squarePosition(square);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(p.x, 0.13, p.z);
      this.highlights.add(ring);
      return ring;
    };
    const addOverlay = (square: string, color: string, opacity: number, y: number) => {
      const p = this.squarePosition(square);
      const overlay = new THREE.Mesh(
        new THREE.PlaneGeometry(TILE - 0.025, TILE - 0.025),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false }),
      );
      overlay.rotation.x = -Math.PI / 2;
      overlay.position.set(p.x, y, p.z);
      this.highlights.add(overlay);
    };
    if (hovered && hovered !== selected) addOverlay(hovered, "#8fc8ff", 0.24, 0.057);
    if (selected) {
      addOverlay(selected, "#ffd45e", 0.34, 0.06);
      addRing(selected, "#ffe58a", 0.47, 1, 0.055);
    }
    legal.forEach((square) => {
      const occupied = this.pieceGroups.has(square);
      addOverlay(square, occupied ? "#ffb14d" : "#56e7a5", occupied ? 0.2 : 0.16, 0.058);
      if (occupied) {
        addRing(square, "#ffb14d", 0.47, 1, 0.06);
      } else {
        const p = this.squarePosition(square);
        const halo = new THREE.Mesh(
          new THREE.CircleGeometry(0.205, 32),
          new THREE.MeshBasicMaterial({ color: "#4df0a8", transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }),
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.set(p.x, 0.075, p.z);
        this.highlights.add(halo);
        const center = new THREE.Mesh(
          new THREE.CircleGeometry(0.095, 24),
          new THREE.MeshBasicMaterial({ color: "#eafff4", transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }),
        );
        center.rotation.x = -Math.PI / 2;
        center.position.set(p.x, 0.078, p.z);
        this.highlights.add(center);
      }
    });
    if (checkSquare) {
      const ring = addRing(checkSquare, "#ff405d", 0.5, 1, 0.065);
      ring.userData.pulse = true;
    }
  }

  setTheme(theme: ChessTheme): void {
    if (theme === this.theme) return;
    this.theme = theme;
    for (const child of [...this.boardGroup.children]) this.disposeObject(child);
    this.boardGroup.clear(); this.squares.clear();
    this.buildBoard();
    for (const [square, group] of this.pieceGroups) {
      this.cancelPieceMove(group);
      const old = group.userData.pieceKey as string;
      const [color, type] = old.split("-");
      const replacement = makePiece({ square: square as PieceView["square"], color: color as "w" | "b", type: type as PieceView["type"] }, PALETTES[theme]);
      replacement.position.copy(group.position);
      this.piecesGroup.remove(group); this.disposeObject(group);
      this.piecesGroup.add(replacement); this.pieceGroups.set(square, replacement);
    }
  }

  setAutoRotate(enabled: boolean): void { this.controls.autoRotate = enabled; }

  setCameraPreset(preset: CameraPreset): void {
    const targets: Record<CameraPreset, THREE.Vector3> = {
      player: new THREE.Vector3(9.8, 10.2, 12.8),
      top: new THREE.Vector3(0, 19, 0.01),
      cinematic: new THREE.Vector3(13.5, 7.2, 8.5),
    };
    this.controls.autoRotate = false;
    const from = this.camera.position.clone();
    const to = targets[preset];
    const start = performance.now();
    const tick = (now: number) => {
      if (this.disposed) return;
      const t = Math.min(1, (now - start) / 700);
      const eased = t * t * (3 - 2 * t);
      this.camera.position.lerpVectors(from, to, eased);
      this.controls.target.set(0, 0, 0);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  flipBoard(): void {
    const from = this.camera.position.clone();
    const to = new THREE.Vector3(-from.x, from.y, -from.z);
    const start = performance.now();
    this.controls.autoRotate = false;
    const tick = (now: number) => {
      if (this.disposed) return;
      const t = Math.min(1, (now - start) / 520);
      const eased = t * t * (3 - 2 * t);
      this.camera.position.lerpVectors(from, to, eased);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private spawnCaptureEffect(position: THREE.Vector3): void {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 32), new THREE.MeshBasicMaterial({ color: "#ffd18a", transparent: true, opacity: 0.95 }));
    ring.rotation.x = Math.PI / 2; ring.position.copy(position); ring.position.y = 0.16; this.effectsGroup.add(ring);
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 420);
      ring.scale.setScalar(1 + t * 3.8); (ring.material as THREE.MeshBasicMaterial).opacity = 1 - t;
      if (t < 1 && !this.disposed) requestAnimationFrame(tick);
      else { this.effectsGroup.remove(ring); this.disposeObject(ring); }
    };
    requestAnimationFrame(tick);
  }

  private disposeObject(object: THREE.Object3D): void {
    object.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.Sprite) {
        if (child instanceof THREE.Mesh) child.geometry.dispose();
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => {
          if ("map" in material && material.map instanceof THREE.Texture) material.map.dispose();
          material.dispose();
        });
      }
    });
  }

  private getSquareFromEvent(event: MouseEvent | PointerEvent): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects([this.piecesGroup, this.boardGroup], true);
    for (const hit of hits) {
      let object: THREE.Object3D | null = hit.object;
      while (object) {
        if (typeof object.userData.square === "string") return object.userData.square as string;
        object = object.parent;
      }
    }
    return null;
  }

  private handlePointerMove = (event: PointerEvent): void => {
    const square = this.getSquareFromEvent(event);
    if (square !== this.hovered) {
      this.hovered = square;
      this.onSquare(square, "hover");
      this.renderer.domElement.style.cursor = square ? "pointer" : "grab";
    }
  };

  private handlePointerLeave = (): void => { this.hovered = null; this.onSquare(null, "hover"); };
  private handleClick = (event: MouseEvent): void => { this.onSquare(this.getSquareFromEvent(event), "click"); };

  private resize(): void {
    const width = this.renderer.domElement.clientWidth || window.innerWidth;
    const height = this.renderer.domElement.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.animationFrame = requestAnimationFrame(this.animate);
    this.controls.update();
    const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.08;
    for (const child of this.highlights.children) {
      if (child.userData.pulse) { child.scale.setScalar(pulse); const material = (child as THREE.Mesh).material as THREE.MeshBasicMaterial; material.opacity = 0.72 + (pulse - 1) * 1.2; }
    }
    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrame);
    for (const frame of this.pieceMoveFrames.values()) cancelAnimationFrame(frame);
    this.pieceMoveFrames.clear();
    window.removeEventListener("resize", this.resize);
    this.renderer.domElement.removeEventListener("pointermove", this.handlePointerMove);
    this.renderer.domElement.removeEventListener("pointerleave", this.handlePointerLeave);
    this.renderer.domElement.removeEventListener("click", this.handleClick);
    this.controls.dispose();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) this.disposeObject(object);
    });
    this.renderer.dispose();
  }
}
