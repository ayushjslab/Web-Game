import * as THREE from "three";

export interface RunnerMaterials {
  gravel: THREE.MeshStandardMaterial;
  sleeper: THREE.MeshStandardMaterial;
  rail: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  trainBody: THREE.MeshPhysicalMaterial;
  trainDark: THREE.MeshStandardMaterial;
  stripe: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  brick: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  gold: THREE.MeshPhysicalMaterial;
  glow: THREE.MeshBasicMaterial;
  rubber: THREE.MeshStandardMaterial;
  hoodie: THREE.MeshPhysicalMaterial;
  pants: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  shoe: THREE.MeshPhysicalMaterial;
  cap: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  warning: THREE.MeshStandardMaterial;
}

function seeded(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function canvasTexture(
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void,
  seed: number,
  width = 512,
  height = 512,
  color = true,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context is unavailable.");
  context.imageSmoothingEnabled = true;
  draw(context, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.userData.seed = seed;
  return texture;
}

function noiseTexture(kind: "gravel" | "steel" | "brick" | "concrete" | "wood" | "glass", seed: number) {
  const random = seeded(seed);
  const width = 512;
  const height = 512;
  const diffuse = canvasTexture((ctx, w, h) => {
    const base: Record<typeof kind, string> = {
      gravel: "#55534e", steel: "#69747b", brick: "#70483d",
      concrete: "#777a78", wood: "#594333", glass: "#173447",
    };
    ctx.fillStyle = base[kind];
    ctx.fillRect(0, 0, w, h);

    if (kind === "gravel") {
      for (let i = 0; i < 14500; i += 1) {
        const shade = 42 + random() * 105;
        const x = random() * w;
        const y = random() * h;
        const rx = 1 + random() * 4.8;
        const ry = 1 + random() * 3.1;
        ctx.fillStyle = \`rgba(\${shade},\${shade * .96},\${shade * .88},.9)\`;
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, random() * Math.PI, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(12,13,14,.22)";
        ctx.fillRect(x + rx * .25, y + ry * .25, 1.4, 1.2);
      }
      for (let i = 0; i < 24; i += 1) {
        const x = random() * w; const y = random() * h;
        const gradient = ctx.createRadialGradient(x, y, 2, x, y, 20 + random() * 35);
        gradient.addColorStop(0, "rgba(13,15,16,.48)");
        gradient.addColorStop(1, "rgba(13,15,16,0)");
        ctx.fillStyle = gradient; ctx.fillRect(x - 60, y - 60, 120, 120);
      }
    } else if (kind === "steel") {
      for (let i = 0; i < 2100; i += 1) {
        const y = random() * h;
        ctx.fillStyle = random() > .5 ? "rgba(245,249,250,.15)" : "rgba(12,20,26,.22)";
        ctx.fillRect(0, y, w, .4 + random() * 2.2);
      }
      for (let x = 0; x < w; x += 48) {
        ctx.fillStyle = "rgba(14,20,25,.18)"; ctx.fillRect(x, 0, 2, h);
      }
      for (let i = 0; i < 80; i += 1) {
        const x = random() * w; const y = random() * h;
        ctx.fillStyle = "rgba(72,42,28,.18)"; ctx.fillRect(x, y, 2 + random() * 3, 10 + random() * 42);
      }
    } else if (kind === "brick") {
      const colors = ["#925c49", "#79493d", "#603d35", "#a16a52", "#71443a"];
      const brickW = 82; const brickH = 34;
      for (let row = 0; row < h / brickH + 1; row += 1) {
        const offset = row % 2 ? -brickW / 2 : 0;
        for (let x = offset; x < w; x += brickW) {
          ctx.fillStyle = colors[Math.floor(random() * colors.length)];
          ctx.fillRect(x + 2, row * brickH + 2, brickW - 4, brickH - 4);
          ctx.fillStyle = "rgba(255,213,176,.07)";
          ctx.fillRect(x + 5, row * brickH + 4, brickW - 10, 2);
        }
      }
      ctx.strokeStyle = "rgba(25,24,23,.72)"; ctx.lineWidth = 5;
      for (let y = 0; y < h; y += brickH) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    } else if (kind === "concrete") {
      for (let i = 0; i < 18000; i += 1) {
        const value = Math.floor(80 + random() * 90);
        ctx.fillStyle = \`rgba(\${value},\${value},\${value},.15)\`;
        ctx.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() * 3);
      }
      for (let i = 0; i < 30; i += 1) {
        ctx.strokeStyle = "rgba(32,35,34,.13)"; ctx.lineWidth = 1 + random() * 2;
        const x = random() * w; const y = random() * h;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + random() * 35 - 18, y + random() * 70); ctx.stroke();
      }
    } else if (kind === "wood") {
      for (let y = 0; y < h; y += 1) {
        const shade = 65 + Math.sin(y * .16) * 7 + random() * 12;
        ctx.fillStyle = \`rgba(\${shade},\${shade * .72},\${shade * .48},.5)\`;
        ctx.fillRect(0, y, w, 1);
      }
      for (let i = 0; i < 38; i += 1) {
        const y = random() * h;
        ctx.strokeStyle = "rgba(20,13,9,.18)"; ctx.lineWidth = 1 + random() * 3;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(w * .3, y - 8, w * .7, y + 8, w, y); ctx.stroke();
      }
    } else {
      const gradient = ctx.createLinearGradient(0, 0, w, h);
      gradient.addColorStop(0, "#0d2433"); gradient.addColorStop(.42, "#5a8390");
      gradient.addColorStop(.52, "#203d4d"); gradient.addColorStop(1, "#0b1b29");
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,.18)";
      ctx.beginPath(); ctx.moveTo(w * .08, 0); ctx.lineTo(w * .24, 0); ctx.lineTo(w * .08, h); ctx.fill();
      ctx.fillStyle = "rgba(250,210,150,.12)"; ctx.fillRect(0, h * .76, w, 2);
    }
  }, seed, width, height, true);

  const bump = canvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#808080"; ctx.fillRect(0, 0, w, h);
    if (kind === "brick") {
      ctx.fillStyle = "#b0b0b0";
      for (let y = 0; y < h; y += 34) for (let x = (Math.floor(y / 34) % 2) * 41; x < w; x += 82) ctx.fillRect(x + 2, y + 2, 78, 30);
    } else if (kind === "gravel") {
      for (let i = 0; i < 12000; i += 1) {
        const shade = 70 + random() * 120;
        ctx.fillStyle = \`rgb(\${shade},\${shade},\${shade})\`;
        ctx.beginPath(); ctx.ellipse(random() * w, random() * h, 1 + random() * 4, 1 + random() * 3, random() * 3, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (let i = 0; i < 7000; i += 1) {
        const shade = 95 + random() * 90;
        ctx.fillStyle = \`rgba(\${shade},\${shade},\${shade},.4)\`;
        ctx.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() * 3);
      }
      if (kind === "steel") for (let x = 0; x < w; x += 42) { ctx.fillStyle = "#a0a0a0"; ctx.fillRect(x, 0, 3, h); }
    }
  }, seed + 17, width, height, false);

  const roughness = canvasTexture((ctx, w, h) => {
    const values: Record<typeof kind, string> = {
      gravel: "#dedede", steel: "#555555", brick: "#d0d0d0",
      concrete: "#e2e2e2", wood: "#c4c4c4", glass: "#252525",
    };
    ctx.fillStyle = values[kind]; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8500; i += 1) {
      const v = Math.floor(random() * 65);
      ctx.fillStyle = \`rgba(\${v},\${v},\${v},.16)\`;
      ctx.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() * 2);
    }
  }, seed + 31, width, height, false);
  return { diffuse, bump, roughness };
}

function texturedMaterial(
  maps: ReturnType<typeof noiseTexture>,
  options: { color?: THREE.ColorRepresentation; roughness: number; metalness?: number; bumpScale?: number },
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: options.color ?? "#ffffff",
    map: maps.diffuse,
    bumpMap: maps.bump,
    bumpScale: options.bumpScale ?? .12,
    roughnessMap: maps.roughness,
    roughness: options.roughness,
    metalness: options.metalness ?? 0,
  });
}

export function createRunnerMaterials(): RunnerMaterials {
  const gravelMaps = noiseTexture("gravel", 17);
  const steelMaps = noiseTexture("steel", 29);
  const brickMaps = noiseTexture("brick", 41);
  const concreteMaps = noiseTexture("concrete", 53);
  const woodMaps = noiseTexture("wood", 67);
  const glassMaps = noiseTexture("glass", 79);

  const steel = texturedMaterial(steelMaps, { roughness: .25, metalness: .85, bumpScale: .035 });
  const trainBody = new THREE.MeshPhysicalMaterial({
    color: "#dce4e6", map: steelMaps.diffuse, bumpMap: steelMaps.bump, bumpScale: .025,
    roughnessMap: steelMaps.roughness, metalness: .78, roughness: .28, clearcoat: .8, clearcoatRoughness: .2,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#a8d5e5", map: glassMaps.diffuse, bumpMap: glassMaps.bump, roughnessMap: glassMaps.roughness,
    metalness: .38, roughness: .12, clearcoat: 1, clearcoatRoughness: .06, transmission: .08,
  });
  const gold = new THREE.MeshPhysicalMaterial({
    color: "#ffd15a", metalness: .92, roughness: .16, clearcoat: 1,
    emissive: "#a85a06", emissiveIntensity: .32,
  });

  return {
    gravel: texturedMaterial(gravelMaps, { roughness: .98, bumpScale: .24 }),
    sleeper: texturedMaterial(woodMaps, { roughness: .92, bumpScale: .18 }),
    rail: new THREE.MeshStandardMaterial({ color: "#aab4ba", metalness: .95, roughness: .22, map: steelMaps.diffuse, bumpMap: steelMaps.bump, bumpScale: .018 }),
    steel,
    trainBody,
    trainDark: new THREE.MeshStandardMaterial({ color: "#1d303c", metalness: .72, roughness: .32 }),
    stripe: new THREE.MeshStandardMaterial({ color: "#f2a62f", metalness: .28, roughness: .36 }),
    glass,
    brick: texturedMaterial(brickMaps, { roughness: .94, bumpScale: .2 }),
    concrete: texturedMaterial(concreteMaps, { roughness: .96, bumpScale: .12 }),
    asphalt: texturedMaterial(concreteMaps, { color: "#4c5050", roughness: .98, bumpScale: .1 }),
    gold,
    glow: new THREE.MeshBasicMaterial({ color: "#ffd45c", toneMapped: false }),
    rubber: new THREE.MeshStandardMaterial({ color: "#111519", roughness: .94 }),
    hoodie: new THREE.MeshPhysicalMaterial({ color: "#e45d36", roughness: .82, clearcoat: .08 }),
    pants: new THREE.MeshStandardMaterial({ color: "#253c50", roughness: .9 }),
    skin: new THREE.MeshStandardMaterial({ color: "#b87955", roughness: .78 }),
    shoe: new THREE.MeshPhysicalMaterial({ color: "#f0eee4", roughness: .4, clearcoat: .35 }),
    cap: new THREE.MeshStandardMaterial({ color: "#1d2d3d", roughness: .62 }),
    wood: texturedMaterial(woodMaps, { roughness: .9, bumpScale: .12 }),
    warning: new THREE.MeshStandardMaterial({ color: "#e34a36", roughness: .55, emissive: "#65170f", emissiveIntensity: .25 }),
  };
}

export function disposeRunnerMaterials(materials: RunnerMaterials): void {
  const textures = new Set<THREE.Texture>();
  for (const material of Object.values(materials)) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    material.dispose();
  }
  textures.forEach((texture) => texture.dispose());
}
