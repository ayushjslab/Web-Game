import * as THREE from "three";
import type { RunnerMaterials } from "./textures";

export interface CharacterRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  shadow: THREE.Mesh;
}

function addMesh<T extends THREE.Mesh>(parent: THREE.Object3D, mesh: T, position?: THREE.Vector3): T {
  if (position) mesh.position.copy(position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(parent: THREE.Object3D, size: [number, number, number], material: THREE.Material, position: [number, number, number], bevel = false): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(...size, bevel ? 2 : 1, bevel ? 2 : 1, bevel ? 2 : 1);
  return addMesh(parent, new THREE.Mesh(geometry, material), new THREE.Vector3(...position));
}

function capsule(parent: THREE.Object3D, radius: number, length: number, material: THREE.Material, position: [number, number, number]): THREE.Mesh {
  return addMesh(parent, new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 5, 12), material), new THREE.Vector3(...position));
}

export function createCharacter(materials: RunnerMaterials, tint?: THREE.ColorRepresentation): CharacterRig {
  const root = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.y = 1.23;
  root.add(torso);

  const hoodieMaterial = materials.hoodie.clone();
  if (tint) hoodieMaterial.color.set(tint);
  capsule(torso, .42, .72, hoodieMaterial, [0, 0, 0]);
  box(torso, [.54, .32, .12], hoodieMaterial, [0, .18, .36], true);

  const backpack = new THREE.Group();
  backpack.position.set(0, -.02, -.38);
  torso.add(backpack);
  box(backpack, [.58, .72, .24], materials.trainDark, [0, 0, 0], true);
  box(backpack, [.42, .12, .27], materials.stripe, [0, -.22, .02], true);
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(.09, .66, .1), hoodieMaterial);
    strap.position.set(side * .31, .04, .32);
    backpack.add(strap);
  }

  const head = new THREE.Group();
  head.position.set(0, .78, .015);
  torso.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(.285, 24, 18), materials.skin);
  face.scale.set(.91, 1.08, .88);
  addMesh(head, face);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.292, 20, 12, 0, Math.PI * 2, 0, Math.PI * .55), materials.cap);
  hair.position.y = .11;
  head.add(hair);
  const brim = box(head, [.46, .055, .29], materials.cap, [0, .105, .2], true);
  brim.rotation.x = -.08;

  const makeArm = (side: -1 | 1) => {
    const upper = new THREE.Group();
    upper.position.set(side * .47, .38, 0);
    torso.add(upper);
    capsule(upper, .125, .36, hoodieMaterial, [0, -.23, 0]);
    const forearm = new THREE.Group();
    forearm.position.y = -.46;
    upper.add(forearm);
    capsule(forearm, .105, .34, materials.skin, [0, -.2, .015]);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.105, 12, 10), materials.skin);
    hand.position.set(0, -.42, .03);
    forearm.add(hand);
    return { upper, forearm };
  };
  const makeLeg = (side: -1 | 1) => {
    const upper = new THREE.Group();
    upper.position.set(side * .21, .72, 0);
    root.add(upper);
    capsule(upper, .16, .43, materials.pants, [0, -.27, 0]);
    const shin = new THREE.Group();
    shin.position.y = -.52;
    upper.add(shin);
    capsule(shin, .12, .35, materials.pants, [0, -.2, 0]);
    box(shin, [.31, .16, .48], materials.rubber, [0, -.43, .13], true);
    box(shin, [.3, .12, .46], materials.shoe, [0, -.36, .15], true);
    box(shin, [.31, .045, .46], materials.glow, [0, -.465, .15]);
    return { upper, shin };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: "#101820", transparent: true, opacity: .32, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.72, 32), shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .018;
  root.add(shadow);

  return {
    root, torso, head, leftArm: leftArm.upper, rightArm: rightArm.upper,
    leftForearm: leftArm.forearm, rightForearm: rightArm.forearm,
    leftLeg: leftLeg.upper, rightLeg: rightLeg.upper,
    leftShin: leftLeg.shin, rightShin: rightLeg.shin, shadow,
  };
}

export function createTrainCar(materials: RunnerMaterials, length = 15): THREE.Group {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 1.82;
  root.add(body);

  const main = new THREE.Mesh(new THREE.BoxGeometry(2.72, 2.9, length), materials.trainBody);
  addMesh(body, main, new THREE.Vector3(0, .12, 0));
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.34, 1.34, length, 20, 1, false, 0, Math.PI), materials.trainDark);
  roof.rotation.x = Math.PI / 2;
  roof.rotation.z = Math.PI / 2;
  roof.position.y = 1.55;
  body.add(roof);

  const frontCab = new THREE.Group();
  frontCab.position.set(0, .02, length / 2 + .04);
  body.add(frontCab);
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.34, .9, 8, 1, false, 0, Math.PI), materials.trainBody);
  nose.rotation.x = Math.PI / 2;
  nose.scale.set(1, 1.35, 1);
  nose.position.z = .22;
  frontCab.add(nose);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.05, .88, .08), materials.glass);
  windshield.position.set(0, .92, .68);
  windshield.rotation.x = -.12;
  frontCab.add(windshield);
  const windshieldFrame = new THREE.Mesh(new THREE.BoxGeometry(2.18, .1, .13), materials.trainDark);
  windshieldFrame.position.set(0, 1.4, .7);
  frontCab.add(windshieldFrame);

  for (const side of [-1, 1]) {
    const x = side * 1.37;
    box(body, [.055, .88, length - 1], materials.trainDark, [x, .2, 0]);
    for (let z = -length / 2 + 1.2; z < length / 2 - .5; z += 2.05) {
      box(body, [.045, .92, 1.5], materials.glass, [side * 1.405, .72, z]);
      box(body, [.09, 1.18, .09], materials.trainDark, [side * 1.43, .72, z - .82]);
      box(body, [.1, .12, 1.62], materials.stripe, [side * 1.43, .1, z]);
    }
    for (let z = -length / 2 + 2; z < length / 2; z += 4.1) {
      box(body, [.06, 1.72, .11], materials.trainDark, [side * 1.43, .15, z]);
      for (const offset of [-.36, .36]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .18, 20), materials.rubber);
        wheel.rotation.z = Math.PI / 2;
        addMesh(root, wheel, new THREE.Vector3(side * 1.12, .55, z + offset));
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .2, 16), materials.rail);
        hub.rotation.z = Math.PI / 2;
        addMesh(root, hub, new THREE.Vector3(side * 1.12, .55, z + offset));
      }
    }
    box(body, [.07, .06, length - 1], materials.stripe, [side * 1.45, -.12, 0]);
  }

  for (let i = 0; i < 7; i += 1) {
    const ac = new THREE.Group();
    ac.position.set(i % 2 ? .48 : -.48, 1.68, -length / 2 + 1.7 + i * 1.7);
    body.add(ac);
    box(ac, [.76, .3, 1.2], materials.trainDark, [0, 0, 0], true);
    for (let rib = -2; rib <= 2; rib += 1) box(ac, [.82, .035, .08], materials.rail, [0, .17, rib * .2]);
  }

  for (const side of [-1, 1]) {
    const headlight = new THREE.Mesh(new THREE.SphereGeometry(.14, 16, 12), materials.glow);
    headlight.position.set(side * .73, .22, length / 2 + .65);
    body.add(headlight);
    const lamp = new THREE.PointLight("#ffe4a3", 3.2, 17, 2);
    lamp.position.copy(headlight.position);
    body.add(lamp);
    const coneMaterial = new THREE.MeshBasicMaterial({ color: "#ffd78a", transparent: true, opacity: .075, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.2, 9, 24, 1, true), coneMaterial);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(side * .73, .22, length / 2 + 4.8);
    body.add(cone);
  }

  box(body, [2.45, .22, .38], materials.trainDark, [0, -.98, length / 2 + .4]);
  box(body, [2.25, .12, .3], materials.rail, [0, -1.1, length / 2 + .58]);
  const ramp = new THREE.Group();
  ramp.position.set(0, -.85, length / 2 + 1.35);
  const rampDeck = box(ramp, [2.55, .13, 2.5], materials.rail, [0, .04, 0]);
  rampDeck.rotation.x = -.25;
  for (const side of [-1, 1]) {
    const rail = box(ramp, [.09, .2, 2.5], materials.stripe, [side * 1.18, .18, 0]);
    rail.rotation.x = -.25;
  }
  root.add(ramp);
  return root;
}

export function createTrackSegment(materials: RunnerMaterials, length = 36): THREE.Group {
  const group = new THREE.Group();
  const bed = new THREE.Mesh(new THREE.BoxGeometry(9.2, .38, length), materials.gravel);
  bed.position.y = -.23; bed.receiveShadow = true; group.add(bed);
  for (const lane of [-3.1, 0, 3.1]) {
    for (const offset of [-1.05, 1.05]) {
      const x = lane + offset;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(.14, .19, length), materials.rail);
      rail.position.set(x, .06, 0); rail.castShadow = true; group.add(rail);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(.035, .035, length), materials.glow);
      inner.position.set(x, .165, 0); group.add(inner);
    }
  }
  const sleeperGeometry = new THREE.BoxGeometry(6.2, .17, .36);
  for (let z = -length / 2 + .2; z < length / 2; z += 1.15) {
    const sleeper = new THREE.Mesh(sleeperGeometry, materials.sleeper);
    sleeper.position.set(0, -.02, z);
    sleeper.receiveShadow = true;
    group.add(sleeper);
  }
  return group;
}

export function createObstacle(materials: RunnerMaterials, kind: "barrier" | "overhead"): THREE.Group {
  const group = new THREE.Group();
  if (kind === "barrier") {
    box(group, [2.45, .92, .56], materials.concrete, [0, .5, 0], true);
    box(group, [2.5, .13, .6], materials.warning, [0, .83, 0]);
    for (let x = -1; x <= 1; x += .5) {
      const stripe = box(group, [.2, .72, .62], materials.warning, [x, .48, 0]);
      stripe.rotation.z = -.34;
    }
  } else {
    box(group, [2.65, .25, .42], materials.warning, [0, 2.05, 0]);
    for (const x of [-1.18, 1.18]) box(group, [.16, 2.2, .2], materials.trainDark, [x, 1.02, 0]);
    for (let x = -1; x <= 1; x += .5) box(group, [.2, .12, .45], materials.stripe, [x, 2.06, 0]);
  }
  return group;
}

export function createCoin(materials: RunnerMaterials): THREE.Group {
  const group = new THREE.Group();
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, .085, 32), materials.gold);
  coin.rotation.x = Math.PI / 2;
  addMesh(group, coin);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.22, .025, 8, 24), materials.glow);
  ring.position.z = .052;
  group.add(ring);
  return group;
}

export function createPowerup(materials: RunnerMaterials, color: THREE.ColorRepresentation): THREE.Group {
  const group = new THREE.Group();
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(.38, 1), new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: .85, metalness: .35, roughness: .22,
  }));
  addMesh(group, core);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.55, .035, 8, 32), new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: .78, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  return group;
}

export function createSkyDome(): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(260, 32, 20);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color("#263b59") },
      middleColor: { value: new THREE.Color("#e58a58") },
      horizonColor: { value: new THREE.Color("#f4c58a") },
    },
    vertexShader: "varying vec3 vWorldPosition; void main(){ vec4 worldPosition=modelMatrix*vec4(position,1.0); vWorldPosition=worldPosition.xyz; gl_Position=projectionMatrix*viewMatrix*worldPosition; }",
    fragmentShader: "uniform vec3 topColor; uniform vec3 middleColor; uniform vec3 horizonColor; varying vec3 vWorldPosition; void main(){ float h=normalize(vWorldPosition).y; vec3 c=mix(horizonColor,middleColor,smoothstep(-.08,.22,h)); c=mix(c,topColor,smoothstep(.18,.78,h)); gl_FragColor=vec4(c,1.0); }",
  });
  return new THREE.Mesh(geometry, material);
}
