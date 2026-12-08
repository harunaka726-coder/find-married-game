import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type Side = "left" | "right";
export type FingerName = "thumb" | "index" | "middle" | "ring" | "pinky";

export const FINGER_NAMES: FingerName[] = ["thumb", "index", "middle", "ring", "pinky"];

/** 現実スケール: 1単位 = 1m。手の全長 ≈ 20cm */
export const TARGET_HAND_LENGTH = 0.2;
/** 指輪の外径 ≈ 1.65cm (指にフィットする小さめ) */
export const TARGET_RING_OUTER_DIAMETER = 0.0165;

export interface RingData {
  mesh: THREE.Mesh<THREE.TorusGeometry, THREE.MeshStandardMaterial>;
  finger: FingerName;
  /** 左手の薬指の指輪だけ true */
  isCorrect: boolean;
}

export interface HandData {
  root: THREE.Group;
  side: Side;
  rings: RingData[];
  /** 左手の薬指に指輪がある (= 既婚者) */
  isMarried: boolean;
  /** プレイヤーがすでに見つけた既婚者か */
  found: boolean;
}

/**
 * 手モデル (hand.glb) は右手。
 * 回転適用後: +y = 指先 / +z = 手の甲側 / 親指が -x。
 * 左手は x 反転で作る。
 */
const MODEL_ORIGIN = new THREE.Vector3(330, 40, -425);

interface FingerAnchor {
  position: [number, number, number];
  direction: [number, number, number];
  radius: number;
}

const FINGER_ANCHORS: Record<FingerName, FingerAnchor> = {
  thumb: { position: [270, 112, -421], direction: [-0.55, 1, 0.2], radius: 10 },
  index: { position: [300, 150, -400], direction: [-0.05, 1, 0.13], radius: 10.5 },
  middle: { position: [329, 150, -403], direction: [0.015, 1, 0.18], radius: 11 },
  ring: { position: [356, 140, -410], direction: [0.05, 1, 0.07], radius: 10.5 },
  pinky: { position: [380, 135, -421], direction: [0.15, 1, 0.1], radius: 9 },
};

const RING_TUBE_WORLD = 0.00105;
const RING_CLEARANCE_WORLD = 0.00045;
const GOLD_COLOR = 0xffc933;
const SKIN_TONES = [0xf1c7a5, 0xe0ac86, 0xc68863, 0x8d5a3b];

const skinMaterials = SKIN_TONES.map(
  (color) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.72,
      metalness: 0.0,
      envMapIntensity: 0.45,
      side: THREE.DoubleSide,
    }),
);

let handGeometry: THREE.BufferGeometry | null = null;
let modelScale = 1;

export async function loadHandModel(): Promise<void> {
  const url = `${import.meta.env.BASE_URL}models/hand.glb`;
  const gltf = await new GLTFLoader().loadAsync(url);
  gltf.scene.updateMatrixWorld(true);

  let source: THREE.Mesh | null = null;
  gltf.scene.traverse((obj) => {
    if (!source && obj instanceof THREE.Mesh) source = obj;
  });
  if (!source) throw new Error("hand.glb にメッシュが見つかりません");
  const mesh: THREE.Mesh = source;

  const geometry = mesh.geometry.clone();
  geometry.applyMatrix4(mesh.matrixWorld);
  geometry.translate(-MODEL_ORIGIN.x, -MODEL_ORIGIN.y, -MODEL_ORIGIN.z);
  geometry.computeBoundingBox();

  const box = geometry.boundingBox;
  if (!box) throw new Error("手モデルの BoundingBox を計算できません");
  const size = new THREE.Vector3();
  box.getSize(size);
  const modelLength = Math.max(size.y, size.x, size.z);
  modelScale = TARGET_HAND_LENGTH / modelLength;
  geometry.scale(modelScale, modelScale, modelScale);
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  handGeometry = geometry;
}

export function getHandModelScale(): number {
  return modelScale;
}

function randomSkin(): THREE.MeshStandardMaterial {
  return skinMaterials[Math.floor(Math.random() * skinMaterials.length)];
}

function createRingMesh(finger: FingerName): RingData["mesh"] {
  const anchor = FINGER_ANCHORS[finger];
  const fingerRadiusWorld = anchor.radius * modelScale;
  const targetMajor = TARGET_RING_OUTER_DIAMETER / 2 - RING_TUBE_WORLD;
  const major = Math.max(fingerRadiusWorld + RING_CLEARANCE_WORLD, targetMajor);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(major, RING_TUBE_WORLD, 20, 48),
    new THREE.MeshStandardMaterial({
      color: GOLD_COLOR,
      metalness: 1.0,
      roughness: 0.22,
      envMapIntensity: 1.4,
      emissive: 0x000000,
    }),
  );
  ring.name = "ring";
  ring.castShadow = true;
  ring.receiveShadow = true;
  ring.position
    .set(...anchor.position)
    .sub(MODEL_ORIGIN)
    .multiplyScalar(modelScale);
  const dir = new THREE.Vector3(...anchor.direction).normalize();
  ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  return ring;
}

export function createHand(side: Side, fingers: FingerName[]): HandData {
  if (!handGeometry) throw new Error("loadHandModel() を先に呼んでください");
  if (fingers.length === 0) throw new Error("指輪を少なくとも1つ指定してください");

  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.x = side === "right" ? 1 : -1;
  root.add(inner);

  const skin = randomSkin().clone();
  const body = new THREE.Mesh(handGeometry, skin);
  body.name = "hand-body";
  body.castShadow = true;
  body.receiveShadow = true;
  inner.add(body);

  const rings: RingData[] = fingers.map((finger) => {
    const mesh = createRingMesh(finger);
    inner.add(mesh);
    return {
      mesh,
      finger,
      isCorrect: side === "left" && finger === "ring",
    };
  });

  return {
    root,
    side,
    rings,
    isMarried: rings.some((r) => r.isCorrect),
    found: false,
  };
}

export function randomizeOrientation(root: THREE.Group, chaos = 1): void {
  const c = THREE.MathUtils.clamp(chaos, 0, 1);
  root.rotation.order = "ZXY";
  const showPalm = Math.random() < 0.35 + 0.3 * c;
  const upsideDown = Math.random() < 0.15 + 0.45 * c;
  const jitter = (range: number) => (Math.random() * 2 - 1) * range * c;

  root.rotation.y = (showPalm ? Math.PI : 0) + jitter(0.35);
  root.rotation.x = jitter(0.28);
  root.rotation.z = (upsideDown ? Math.PI : 0) + jitter(0.45);
}

/** つり革を掴む手: 指先が上 (+Y) */
export function orientHandUpward(root: THREE.Group): void {
  root.rotation.order = "ZXY";
  const showPalm = Math.random() < 0.45;
  root.rotation.x = (Math.random() - 0.5) * 0.12;
  root.rotation.y = (showPalm ? Math.PI : 0) + (Math.random() - 0.5) * 0.5;
  root.rotation.z = (Math.random() - 0.5) * 0.15;
}

export function disposeHand(hand: HandData): void {
  hand.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.name === "hand-body") {
      obj.material.dispose();
    }
  });
  for (const ring of hand.rings) {
    ring.mesh.geometry.dispose();
    ring.mesh.material.dispose();
  }
}

function applyGhostMaterial(hand: HandData): void {
  hand.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;
    if (obj.name === "hand-body") {
      mat.color.set(0x6a6e78);
      mat.roughness = 0.9;
      mat.metalness = 0;
      mat.transparent = true;
      mat.opacity = 0.28;
      mat.depthWrite = false;
      mat.emissive.set(0x000000);
      mat.emissiveIntensity = 0;
      mat.needsUpdate = true;
    }
  });
  for (const ring of hand.rings) {
    ring.mesh.material.color.set(0x888888);
    ring.mesh.material.metalness = 0.15;
    ring.mesh.material.roughness = 0.75;
    ring.mesh.material.transparent = true;
    ring.mesh.material.opacity = 0.25;
    ring.mesh.material.emissive.set(0x111111);
    ring.mesh.material.emissiveIntensity = 0.1;
    ring.mesh.scale.setScalar(1);
    ring.mesh.material.needsUpdate = true;
  }
}

export function markHandDead(hand: HandData): void {
  hand.found = true;
  applyGhostMaterial(hand);
}

export function markHandGhost(hand: HandData): void {
  applyGhostMaterial(hand);
}

export function markHandRevealCorrect(hand: HandData): void {
  hand.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj.name !== "hand-body") return;
    const mat = obj.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;
    mat.transparent = false;
    mat.opacity = 1;
    mat.depthWrite = true;
    mat.emissive.set(0x553308);
    mat.emissiveIntensity = 0.45;
    mat.needsUpdate = true;
  });
  for (const ring of hand.rings) {
    if (!ring.isCorrect) continue;
    ring.mesh.material.emissive.set(0xffaa00);
    ring.mesh.material.emissiveIntensity = 2.2;
    ring.mesh.material.color.set(0xffe066);
    ring.mesh.material.metalness = 1;
    ring.mesh.material.roughness = 0.12;
    ring.mesh.material.transparent = false;
    ring.mesh.material.opacity = 1;
    ring.mesh.scale.setScalar(1.5);
    ring.mesh.material.needsUpdate = true;
  }
}
