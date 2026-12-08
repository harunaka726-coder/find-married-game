import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type HandSlotPose = "up" | "free";

export interface HandSlot {
  position: THREE.Vector3;
  /** up = つり革など、指先を上に向ける */
  pose: HandSlotPose;
}

/** 手がめり込まないための障害物 (ローカル AABB) */
export interface ObstacleBox {
  min: THREE.Vector3;
  max: THREE.Vector3;
}

/** 1単位 = 1m のステージ環境 */
export interface StageEnvironment {
  root: THREE.Group;
  contentRoot: THREE.Group;
  handSlots: HandSlot[];
  obstacles: ObstacleBox[];
  focus: THREE.Vector3;
  orbitRadius: number;
  standPath?: ReadonlyArray<{ x: number; z: number }>;
  mood: "train" | "izakaya";
  update(now: number): void;
  dispose(): void;
}

export function makeObstacleBox(
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
): ObstacleBox {
  return {
    min: new THREE.Vector3(cx - sx / 2, cy - sy / 2, cz - sz / 2),
    max: new THREE.Vector3(cx + sx / 2, cy + sy / 2, cz + sz / 2),
  };
}

/** 点を AABB の外へ最短で押し出す。radius は手のおおよその半径 */
export function pushOutOfObstacles(
  point: THREE.Vector3,
  obstacles: ObstacleBox[],
  radius: number,
): void {
  for (const obs of obstacles) {
    const min = obs.min.clone().addScalar(-radius);
    const max = obs.max.clone().addScalar(radius);
    if (
      point.x < min.x ||
      point.x > max.x ||
      point.y < min.y ||
      point.y > max.y ||
      point.z < min.z ||
      point.z > max.z
    ) {
      continue;
    }
    const dxMin = point.x - min.x;
    const dxMax = max.x - point.x;
    const dyMin = point.y - min.y;
    const dyMax = max.y - point.y;
    const dzMin = point.z - min.z;
    const dzMax = max.z - point.z;
    const best = Math.min(dxMin, dxMax, dyMin, dyMax, dzMin, dzMax);
    if (best === dxMin) point.x = min.x;
    else if (best === dxMax) point.x = max.x;
    else if (best === dyMin) point.y = min.y;
    else if (best === dyMax) point.y = max.y;
    else if (best === dzMin) point.z = min.z;
    else point.z = max.z;
  }
}

// ---------- Prop library (GLB) ----------

type PropId = "bag" | "beer" | "menu" | "smartphone" | "sushi" | "table";

interface PropTarget {
  /** 高さ優先 (m) */
  height?: number;
  /** 幅優先 (m) — 短い水平辺を幅とみなす */
  width?: number;
  /** 最大辺 (m) */
  maxDim?: number;
  /** 長さ優先 (m) — 長い水平辺 */
  length?: number;
  /** 複数制約時: contain=min / balance=幾何平均 */
  fit?: "contain" | "balance";
}

/** 手 (20cm) と釣り合う現実スケール目標 */
const PROP_TARGETS: Record<PropId, PropTarget> = {
  bag: { height: 0.2, maxDim: 0.24, fit: "contain" },
  beer: { height: 0.15 },
  menu: { height: 0.26 },
  smartphone: { height: 0.08, maxDim: 0.09, fit: "contain" },
  sushi: { width: 0.32, maxDim: 0.36, fit: "contain" },
  table: { height: 0.75, width: 1.6, fit: "balance" },
};

const PROP_FILES: Record<PropId, string> = {
  bag: "models/bag.glb",
  beer: "models/beer.glb",
  menu: "models/menu.glb",
  smartphone: "models/smartphone.glb",
  sushi: "models/sushi.glb",
  table: "models/table.glb",
};

interface PropTemplate {
  /** 底面 y=0・XZ中心の正規化済みテンプレ */
  root: THREE.Group;
  size: THREE.Vector3;
}

const propTemplates: Partial<Record<PropId, PropTemplate>> = {};

const sharedMats = {
  metal: new THREE.MeshStandardMaterial({
    color: 0xc5ccd4,
    metalness: 0.95,
    roughness: 0.18,
    envMapIntensity: 1.2,
  }),
  metalDark: new THREE.MeshStandardMaterial({
    color: 0x5a626c,
    metalness: 0.88,
    roughness: 0.32,
    envMapIntensity: 1.0,
  }),
  strap: new THREE.MeshStandardMaterial({
    color: 0x1e2228,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.25,
  }),
  strapRing: new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    metalness: 0.85,
    roughness: 0.28,
    envMapIntensity: 1.1,
  }),
  floorTrain: new THREE.MeshStandardMaterial({
    color: 0x2c323a,
    roughness: 0.88,
    metalness: 0.12,
    envMapIntensity: 0.3,
  }),
  ceilingTrain: new THREE.MeshStandardMaterial({
    color: 0x4a525c,
    roughness: 0.62,
    metalness: 0.22,
    envMapIntensity: 0.35,
  }),
  wallTrain: new THREE.MeshStandardMaterial({
    color: 0x3e4650,
    roughness: 0.7,
    metalness: 0.18,
    envMapIntensity: 0.4,
  }),
  floorIzakaya: new THREE.MeshStandardMaterial({
    color: 0x241610,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.15,
  }),
};

for (const mat of Object.values(sharedMats)) {
  mat.userData.shared = true;
}

function setShadow(obj: THREE.Object3D, cast: boolean, receive: boolean): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
  });
}

function disposeMaterial(mat: THREE.Material): void {
  if (mat.userData?.shared || mat.userData?.fromPropTemplate) return;
  mat.dispose();
}

function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    // テンプレ由来の共有ジオメトリは破棄しない
    if (!mesh.userData?.fromPropTemplate) {
      mesh.geometry?.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach(disposeMaterial);
    else if (mat) disposeMaterial(mat);
  });
}

function markTemplateTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.userData.fromPropTemplate = true;
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach((m) => (m.userData.fromPropTemplate = true));
    else if (mat) mat.userData.fromPropTemplate = true;
  });
}

function computeFitScale(size: THREE.Vector3, target: PropTarget): number {
  const scales: number[] = [];
  const horizShort = Math.min(size.x, size.z);
  const horizLong = Math.max(size.x, size.z);
  if (target.height && size.y > 1e-6) scales.push(target.height / size.y);
  if (target.width && horizShort > 1e-6) scales.push(target.width / horizShort);
  if (target.length && horizLong > 1e-6) scales.push(target.length / horizLong);
  if (target.maxDim) {
    const m = Math.max(size.x, size.y, size.z);
    if (m > 1e-6) scales.push(target.maxDim / m);
  }
  if (!scales.length) return 1;
  if (scales.length === 1) return scales[0];
  if (target.fit === "contain") return Math.min(...scales);
  const logAvg = scales.reduce((s, v) => s + Math.log(v), 0) / scales.length;
  return Math.exp(logAvg);
}

/**
 * GLB を読み込み、目標サイズへ均一スケール。
 * 底面を y=0、XZ を中心に揃えたテンプレを返す。
 */
function normalizePropScene(scene: THREE.Object3D, target: PropTarget): PropTemplate {
  const root = new THREE.Group();
  const model = scene.clone(true);
  root.add(model);
  root.updateMatrixWorld(true);

  const box0 = new THREE.Box3().setFromObject(root);
  const size0 = new THREE.Vector3();
  box0.getSize(size0);
  const scale = computeFitScale(size0, target);
  model.scale.multiplyScalar(scale);
  root.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  model.position.x += -center.x;
  model.position.z += -center.z;
  model.position.y += -box.min.y;
  root.updateMatrixWorld(true);

  const box2 = new THREE.Box3().setFromObject(root);
  const size2 = new THREE.Vector3();
  box2.getSize(size2);

  markTemplateTree(root);
  setShadow(root, true, true);

  return { root, size: size2 };
}

async function loadGltfScene(relUrl: string): Promise<THREE.Group> {
  const url = `${import.meta.env.BASE_URL}${relUrl}`;
  const gltf = await new GLTFLoader().loadAsync(url);
  gltf.scene.updateMatrixWorld(true);
  return gltf.scene;
}

/** 起動時に環境用 GLB をすべて読み込み・正規化 */
export async function loadEnvironmentModels(): Promise<void> {
  const ids = Object.keys(PROP_FILES) as PropId[];
  await Promise.all(
    ids.map(async (id) => {
      const scene = await loadGltfScene(PROP_FILES[id]);
      propTemplates[id] = normalizePropScene(scene, PROP_TARGETS[id]);
    }),
  );
}

function cloneProp(id: PropId): THREE.Group {
  const tmpl = propTemplates[id];
  if (!tmpl) throw new Error(`環境モデル未ロード: ${id} (loadEnvironmentModels を先に呼んでください)`);
  // マテリアルは共有 (グレー化時に clone する)。毎回 clone すると居酒屋起動が重い
  const clone = tmpl.root.clone(true);
  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.userData.fromPropTemplate = true;
  });
  return clone;
}

function propSize(id: PropId): THREE.Vector3 {
  return propTemplates[id]?.size.clone() ?? new THREE.Vector3(0.2, 0.2, 0.2);
}

/** 床置き: 底面が y に接地 */
function placeOnFloor(obj: THREE.Object3D, x: number, floorY: number, z: number, rotY = 0): void {
  obj.position.set(x, floorY, z);
  obj.rotation.y = rotY;
}

/** テーブル天面置き: 底面が surfaceY に接地 */
function placeOnSurface(obj: THREE.Object3D, x: number, surfaceY: number, z: number, rotY = 0): void {
  obj.position.set(x, surfaceY, z);
  obj.rotation.y = rotY;
}

function makeStrap(x: number, z: number): THREE.Group {
  const ceilingY = 2.15;
  const beltH = 0.42;
  const ringR = 0.055;
  const g = new THREE.Group();

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.018, beltH, 0.006), sharedMats.strap);
  belt.position.y = ceilingY - beltH / 2;
  g.add(belt);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.007, 10, 24), sharedMats.strapRing);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = ceilingY - beltH - ringR * 0.15;
  g.add(ring);

  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 10), sharedMats.metalDark);
  mount.position.y = ceilingY + 0.01;
  g.add(mount);

  g.position.set(x, 0, z);
  setShadow(g, true, true);
  return g;
}

function makePole(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const h = 2.15;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, h, 16), sharedMats.metal);
  pole.position.y = h / 2;
  g.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.025, 16), sharedMats.metalDark);
  base.position.y = 0.012;
  g.add(base);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.02, 16), sharedMats.metalDark);
  top.position.y = h - 0.01;
  g.add(top);
  g.position.set(x, 0, z);
  setShadow(g, true, true);
  return g;
}

/** 電車内 (手続き型の車体 + カバン/スマホ GLB) */
export function createTrainEnvironment(): StageEnvironment {
  const root = new THREE.Group();
  root.name = "env-train";
  const cabin = new THREE.Group();
  root.add(cabin);

  const ceilingY = 2.15;
  const carW = 3.0;
  const carLen = 7.5;
  const carZ = -3.2;

  const floor = new THREE.Mesh(new THREE.BoxGeometry(carW, 0.04, carLen), sharedMats.floorTrain);
  floor.position.set(0, -0.02, carZ);
  floor.receiveShadow = true;
  cabin.add(floor);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(carW, 0.04, carLen), sharedMats.ceilingTrain);
  ceiling.position.set(0, ceilingY + 0.02, carZ);
  ceiling.receiveShadow = true;
  cabin.add(ceiling);

  const dadoH = 0.85;
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.04, dadoH, carLen), sharedMats.wallTrain);
  wallL.position.set(-carW / 2, dadoH / 2, carZ);
  wallL.receiveShadow = true;
  cabin.add(wallL);
  const wallR = wallL.clone();
  wallR.position.x = carW / 2;
  cabin.add(wallR);

  const windowMat = new THREE.MeshPhysicalMaterial({
    color: 0x9eb6d0,
    transparent: true,
    opacity: 0.22,
    roughness: 0.05,
    metalness: 0.05,
    transmission: 0.7,
    thickness: 0.02,
    envMapIntensity: 0.6,
  });
  for (const x of [-carW / 2 + 0.01, carW / 2 - 0.01]) {
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.15, carLen - 0.4), windowMat);
    glass.position.set(x, dadoH + 0.55, carZ);
    cabin.add(glass);
  }

  const strapSlots: Array<[number, number]> = [
    [-0.55, -1.0],
    [0.55, -1.0],
    [-0.55, -2.2],
    [0.55, -2.2],
    [-0.55, -3.4],
    [0.55, -3.4],
    [-0.55, -4.6],
    [0.55, -4.6],
    [-0.55, -5.6],
    [0.55, -5.6],
  ];
  for (const [x, z] of strapSlots) cabin.add(makeStrap(x, z));

  const poleSlots: Array<[number, number]> = [
    [-0.95, -1.6],
    [0.95, -1.6],
    [-0.95, -3.4],
    [0.95, -3.4],
    [0, -2.5],
    [-0.95, -5.0],
    [0.95, -5.0],
  ];
  for (const [x, z] of poleSlots) cabin.add(makePole(x, z));

  const bagSlots: Array<[number, number, number]> = [
    [-0.35, -0.85, 0.15],
    [0.4, -1.35, -0.4],
    [-0.7, -2.7, 0.55],
    [0.65, -3.9, -0.2],
    [0.1, -2.0, 0.7],
  ];
  const bagH = propSize("bag").y;
  for (const [x, z, rotY] of bagSlots) {
    const bag = cloneProp("bag");
    placeOnFloor(bag, x, 0, z, rotY);
    cabin.add(bag);
  }

  const phoneSlots: Array<[number, number, number, number, number]> = [
    [-0.2, 0.52, -0.95, 0.35, -1.1],
    [0.55, 0.48, -1.45, -0.8, -1.0],
    [-0.55, 0.55, -2.75, 1.0, -0.95],
    [0.35, 0.5, -4.0, 0.2, -1.05],
  ];
  for (const [x, y, z, rotY, tilt] of phoneSlots) {
    const phone = cloneProp("smartphone");
    phone.position.set(x, y, z);
    phone.rotation.set(tilt, rotY, 0.05);
    cabin.add(phone);
  }

  const handSlots: HandSlot[] = [
    ...([
      [-0.55, 1.48, -1.0],
      [0.55, 1.48, -1.0],
      [-0.55, 1.48, -2.2],
      [0.55, 1.48, -2.2],
      [-0.55, 1.48, -3.4],
      [0.55, 1.48, -3.4],
      [-0.55, 1.48, -4.6],
      [0.55, 1.48, -4.6],
    ] as const).map(([x, y, z]) => ({
      position: new THREE.Vector3(x, y, z),
      pose: "up" as const,
    })),
    ...([
      [-0.78, 1.32, -1.6],
      [0.78, 1.32, -1.6],
      [0.16, 1.32, -2.5],
      [-0.78, 1.32, -3.4],
      [0.78, 1.32, -3.4],
      [-0.78, 1.32, -5.0],
      [0.78, 1.32, -5.0],
      [0.12, 0.55, -0.85],
      [0.72, 0.48, -1.55],
      [-0.95, 0.48, -2.7],
    ] as const).map(([x, y, z]) => ({
      position: new THREE.Vector3(x, y, z),
      pose: "free" as const,
    })),
  ];

  const bagFootprint = propSize("bag");
  const obstacles: ObstacleBox[] = [
    ...poleSlots.map(([x, z]) => makeObstacleBox(x, 1.1, z, 0.08, 2.2, 0.08)),
    ...bagSlots.map(([x, z]) =>
      makeObstacleBox(x, bagH / 2, z, bagFootprint.x, bagH, bagFootprint.z),
    ),
    ...strapSlots.map(([x, z]) => makeObstacleBox(x, 1.7, z, 0.12, 0.2, 0.12)),
    makeObstacleBox(0, -0.05, carZ, carW, 0.1, carLen),
  ];

  const standPath = [
    { x: 0, z: -0.45 },
    { x: 0.85, z: -1.3 },
    { x: 0.85, z: -2.5 },
    { x: 0.85, z: -3.8 },
    { x: 0, z: -5.1 },
    { x: -0.85, z: -3.8 },
    { x: -0.85, z: -2.5 },
    { x: -0.85, z: -1.3 },
  ] as const;

  const swayPhase = Math.random() * Math.PI * 2;

  return {
    root,
    contentRoot: cabin,
    handSlots,
    obstacles,
    focus: new THREE.Vector3(0, 1.4, -2.8),
    orbitRadius: 1.0,
    standPath,
    mood: "train",
    update(now: number) {
      const t = now * 0.001;
      cabin.rotation.z = Math.sin(t * 1.35 + swayPhase) * 0.008;
      cabin.rotation.x = Math.sin(t * 0.9 + swayPhase * 0.7) * 0.004;
      cabin.position.y = Math.sin(t * 1.7 + swayPhase) * 0.012;
      cabin.position.x = Math.sin(t * 0.75 + swayPhase) * 0.01;
    },
    dispose() {
      disposeObject(root);
      windowMat.dispose();
    },
  };
}

/** 居酒屋 */
export function createIzakayaEnvironment(): StageEnvironment {
  const root = new THREE.Group();
  root.name = "env-izakaya";

  const floor = new THREE.Mesh(new THREE.BoxGeometry(6, 0.05, 6), sharedMats.floorIzakaya);
  floor.position.set(0, -0.025, -2.4);
  floor.receiveShadow = true;
  root.add(floor);

  const tableZ = -2.4;
  const table = cloneProp("table");
  const tableSize = propSize("table");
  placeOnFloor(table, 0, 0, tableZ, 0);
  root.add(table);

  const surfaceY = tableSize.y; // 正規化済みテーブル天面

  const mugSlots: Array<[number, number, number]> = [
    [-0.55, -2.05, 0.3],
    [-0.25, -2.15, -0.4],
    [0.45, -2.55, 0.8],
    [0.6, -2.1, -0.2],
    [-0.6, -2.7, 1.1],
    [0.1, -2.85, 0.15],
  ];
  const beerSize = propSize("beer");
  for (const [x, z, rot] of mugSlots) {
    const beer = cloneProp("beer");
    placeOnSurface(beer, x, surfaceY, z, rot);
    root.add(beer);
  }

  const sushiSlots: Array<[number, number, number]> = [
    [0.05, -2.35, 0.25],
    [-0.35, -2.6, -0.5],
  ];
  const sushiSize = propSize("sushi");
  for (const [x, z, rot] of sushiSlots) {
    const sushi = cloneProp("sushi");
    placeOnSurface(sushi, x, surfaceY, z, rot);
    root.add(sushi);
  }

  const menuSlots: Array<[number, number, number]> = [
    [0.55, -2.75, -0.35],
    [-0.65, -2.15, 0.55],
    [0.25, -2.0, 0.1],
  ];
  for (const [x, z, rotY] of menuSlots) {
    const menu = cloneProp("menu");
    // 少し立てかけて天面に接地
    menu.rotation.x = -0.35;
    menu.rotation.y = rotY;
    menu.position.set(x, surfaceY, z);
    root.add(menu);
  }

  const warm1 = new THREE.PointLight(0xffa45a, 4.5, 6, 2);
  warm1.position.set(0, 2.1, tableZ);
  root.add(warm1);
  const warm2 = new THREE.PointLight(0xffcc88, 2.2, 4, 2);
  warm2.position.set(-1.2, 1.7, -1.6);
  root.add(warm2);
  const warm3 = new THREE.PointLight(0xff9966, 2.0, 4, 2);
  warm3.position.set(1.1, 1.6, -3.2);
  root.add(warm3);

  for (const [lx, lz] of [
    [0, tableZ],
    [-1.1, -1.7],
    [1.0, -3.1],
  ] as const) {
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 0.12, 16, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xb86a32,
        side: THREE.DoubleSide,
        roughness: 0.82,
        metalness: 0.0,
        emissive: 0x3a1808,
        emissiveIntensity: 0.4,
        envMapIntensity: 0.2,
      }),
    );
    shade.position.set(lx, 2.05, lz);
    root.add(shade);
  }

  const handSlots: HandSlot[] = [
    [-0.55, 0.86, -1.88],
    [-0.05, 0.86, -1.88],
    [0.45, 0.86, -1.88],
    [0.92, 0.86, -2.05],
    [0.92, 0.86, -2.4],
    [0.92, 0.86, -2.75],
    [0.4, 0.86, -3.0],
    [-0.15, 0.86, -3.0],
    [-0.65, 0.86, -2.95],
    [-0.92, 0.86, -2.55],
    [-0.92, 0.86, -2.15],
    [0.65, 0.86, -1.95],
    [-0.4, 0.86, -1.95],
    [0.55, 0.86, -2.95],
    [-0.5, 0.86, -2.95],
    [0.0, 0.86, -1.9],
  ].map(([x, y, z]) => ({
    position: new THREE.Vector3(x, y, z),
    pose: "free" as const,
  }));

  // 手の高さはテーブル天面より少し上に合わせる
  for (const slot of handSlots) {
    slot.position.y = surfaceY + 0.1;
  }

  const obstacles: ObstacleBox[] = [
    makeObstacleBox(0, surfaceY / 2, tableZ, tableSize.x, surfaceY, tableSize.z),
    ...mugSlots.map(([x, z]) =>
      makeObstacleBox(x, surfaceY + beerSize.y / 2, z, beerSize.x, beerSize.y, beerSize.z),
    ),
    ...sushiSlots.map(([x, z]) =>
      makeObstacleBox(x, surfaceY + sushiSize.y / 2, z, sushiSize.x, sushiSize.y, sushiSize.z),
    ),
    ...menuSlots.map(([x, z]) => makeObstacleBox(x, surfaceY + 0.12, z, 0.2, 0.26, 0.08)),
  ];

  return {
    root,
    contentRoot: root,
    handSlots,
    obstacles,
    focus: new THREE.Vector3(0, Math.max(0.9, surfaceY + 0.15), tableZ),
    orbitRadius: 2.3,
    mood: "izakaya",
    update() {},
    dispose() {
      disposeObject(root);
    },
  };
}

export function createStageEnvironment(stageId: string): StageEnvironment | null {
  if (stageId.startsWith("train")) return createTrainEnvironment();
  if (stageId.startsWith("izakaya")) return createIzakayaEnvironment();
  return null;
}
