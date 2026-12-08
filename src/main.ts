import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import "./style.css";
import {
  FINGER_NAMES,
  createHand,
  disposeHand,
  loadHandModel,
  markHandDead,
  markHandGhost,
  markHandRevealCorrect,
  orientHandUpward,
  randomizeOrientation,
} from "./hand";
import type { FingerName, HandData, Side } from "./hand";
import { MAX_LIVES, STAGES } from "./stages";
import type { StageConfig } from "./stages";
import {
  getLang,
  getLangSetting,
  initI18n,
  marriedHint,
  onLangChange,
  setLangSetting,
  t,
  type LangSetting,
} from "./i18n";
import {
  isAudioMuted,
  playCorrect,
  playSmack,
  playTimeTick,
  playTimeout,
  playWeddingMarch,
  playWrong,
  setStageAmbient,
  stopStageAmbient,
  stopWeddingMarch,
  toggleAudioMuted,
  unlockAudio,
} from "./audio";
import { initAds, showInterstitial, syncAdSoundConfig } from "./ads";
import { shareStageResult } from "./share";
import { PRIVACY_POLICY_URL } from "./site";
import {
  clearSpeechBubbles,
  pickAccuse,
  pickAmbient,
  pickCorrectReply,
  pickWrongReply,
  showSpeechBubble,
} from "./speech";
import {
  createStageEnvironment,
  loadEnvironmentModels,
  pushOutOfObstacles,
} from "./environment";
import type { StageEnvironment } from "./environment";

const NEXT_STEP_DELAY_MS = 1400;
/** 手の群れの中心 (まわり込み時にここを見る) — 1単位=1m */
const SCENE_FOCUS = new THREE.Vector3(0, 1.4, -2.8);
/** 水平一周の立ち位置数 (＜＞で循環) */
const ORBIT_COUNT = 8;
let orbitRadius = 2.1;
/** 環境が渡す車内立ち位置。null なら円軌道 */
let standPath: ReadonlyArray<{ x: number; z: number }> | null = null;
/** 上下: 斜め上 / 通常 / 斜め下 (目線高さ基準) — 電車はステージ適用時に上書き */
const STAND_V_DEFAULT = [
  { y: 1.85, pitchBias: THREE.MathUtils.degToRad(-10) },
  { y: 1.55, pitchBias: 0 },
  { y: 1.2, pitchBias: THREE.MathUtils.degToRad(8) },
] as const;
let STAND_V: ReadonlyArray<{ y: number; pitchBias: number }> = STAND_V_DEFAULT;
/** 立ち位置基準からの首振り微調整 */
const LOOK_FINE_YAW = THREE.MathUtils.degToRad(35);
const LOOK_FINE_PITCH = THREE.MathUtils.degToRad(28);
const LOOK_SENSITIVITY = 0.0042;
/** タッチ操作の首振り感度（ズーム時は FOV 比でさらに減衰） */
const LOOK_SENSITIVITY_TOUCH = 0.0019;
/** ＜＞移動をゆっくり */
const STAND_MOVE_DURATION_MS = 580;
/** タップとドラッグの判定閾値 (px) */
const CLICK_DRAG_THRESHOLD_PX = 5;
/** FOV: 初期60° 〜 最大ズーム20° */
const EXPLORE_FOV_DEFAULT = 60;
const EXPLORE_FOV_MIN = 20;
const EXPLORE_FOV_MAX = 60;

type Phase =
  | "loading"
  | "opening"
  | "ready"
  | "playing"
  | "resolving"
  | "stageclear"
  | "gameover"
  | "ending";

type StageOutcome =
  | { kind: "clear"; timeSec: number }
  | { kind: "retire" }
  | { kind: "time" }
  | { kind: "lives" };

// ---------- DOM ----------
const canvas = document.getElementById("game") as HTMLCanvasElement;
const hudEl = document.getElementById("hud") as HTMLDivElement;
const messageEl = document.getElementById("message") as HTMLDivElement;
const stageProgressEl = document.getElementById("stage-progress") as HTMLDivElement;
const stageLabelEl = document.getElementById("stage-label") as HTMLDivElement;
const livesEl = document.getElementById("lives") as HTMLDivElement;
const foundStatusEl = document.getElementById("found-status") as HTMLDivElement;
const timerEl = document.getElementById("timer") as HTMLDivElement;
const timerBarTrack = document.getElementById("timer-bar-track") as HTMLDivElement;
const timerBarFill = document.getElementById("timer-bar-fill") as HTMLDivElement;
const lookTurnUi = document.getElementById("look-turn-ui") as HTMLDivElement;
const lookLeftBtn = document.getElementById("look-left") as HTMLButtonElement;
const lookRightBtn = document.getElementById("look-right") as HTMLButtonElement;
const lookUpBtn = document.getElementById("look-up") as HTMLButtonElement;
const lookDownBtn = document.getElementById("look-down") as HTMLButtonElement;
const exploreUi = document.getElementById("explore-ui") as HTMLDivElement;
const minimapCanvas = document.getElementById("minimap") as HTMLCanvasElement;
const overlayEl = document.getElementById("overlay") as HTMLDivElement;
const overlayTitleEl = document.getElementById("overlay-title") as HTMLDivElement;
const overlayDetailEl = document.getElementById("overlay-detail") as HTMLDivElement;
const stageSelectEl = document.getElementById("stage-select") as HTMLDivElement;
const retryButton = document.getElementById("retry-button") as HTMLButtonElement;
const retireButton = document.getElementById("retire-button") as HTMLButtonElement;
const stageStartWrap = document.getElementById("stage-start-wrap") as HTMLDivElement;
const stageStartNameEl = document.getElementById("stage-start-name") as HTMLDivElement;
const stageStartButton = document.getElementById("stage-start-button") as HTMLButtonElement;
const muteButton = document.getElementById("mute-button") as HTMLButtonElement;
const menuButton = document.getElementById("menu-button") as HTMLButtonElement;
const chromeMenu = document.getElementById("chrome-menu") as HTMLDivElement;
const langButton = document.getElementById("lang-button") as HTMLButtonElement;
const langDropdown = document.getElementById("lang-dropdown") as HTMLDivElement;
const howtoLink = document.getElementById("howto-link") as HTMLAnchorElement;
const openingScreen = document.getElementById("opening-screen") as HTMLDivElement;
const endingScreen = document.getElementById("ending-screen") as HTMLDivElement;
const openingTitle = document.getElementById("opening-title") as HTMLHeadingElement;
const openingSubtitle = document.getElementById("opening-subtitle") as HTMLParagraphElement;
const openingLead = document.getElementById("opening-lead") as HTMLParagraphElement;
const openingHow1 = document.getElementById("opening-how1") as HTMLLIElement;
const openingHow2 = document.getElementById("opening-how2") as HTMLLIElement;
const openingHow3 = document.getElementById("opening-how3") as HTMLLIElement;
const openingStartBtn = document.getElementById("opening-start") as HTMLButtonElement;
const endingTitle = document.getElementById("ending-title") as HTMLHeadingElement;
const endingMessage = document.getElementById("ending-message") as HTMLParagraphElement;
const endingAgainBtn = document.getElementById("ending-again") as HTMLButtonElement;
const endingOpeningBtn = document.getElementById("ending-opening") as HTMLButtonElement;
const endingCreditsTitle = document.getElementById("ending-credits-title") as HTMLHeadingElement;
const shareButton = document.getElementById("share-button") as HTMLButtonElement;
const footerPrivacy = document.getElementById("footer-privacy") as HTMLAnchorElement;
const footerContact = document.getElementById("footer-contact") as HTMLAnchorElement;
const footerWorks = document.getElementById("footer-works") as HTMLAnchorElement;
const footerCopyright = document.getElementById("footer-copyright") as HTMLSpanElement;
const prestartVeil = document.getElementById("prestart-veil") as HTMLDivElement;
const minimapCtx = minimapCanvas.getContext("2d");

function stageName(stage: StageConfig): string {
  return t(stage.nameKey);
}

function lifeRingSvg(filled: boolean): string {
  const band = filled ? "#ffd95a" : "#6a7080";
  const bandDark = filled ? "#a87412" : "#3d4250";
  const gem = filled ? "#fff1a8" : "#9aa0b0";
  const gemStroke = filled ? "#d4a017" : "#5a6070";
  return `<svg viewBox="0 0 32 32" aria-hidden="true">
  <circle cx="16" cy="17" r="10.2" fill="none" stroke="${bandDark}" stroke-width="5.6"/>
  <circle cx="16" cy="17" r="10.2" fill="none" stroke="${band}" stroke-width="3.6"/>
  <circle cx="16" cy="17" r="6.2" fill="none" stroke="rgba(20,16,8,0.45)" stroke-width="1.3"/>
  <path d="M12.4 8.4 C13.5 5.8, 18.5 5.8, 19.6 8.4 L18.2 9.2 C17.4 7.7, 14.6 7.7, 13.8 9.2 Z" fill="${band}"/>
  <circle cx="16" cy="7.1" r="2.4" fill="${gem}" stroke="${gemStroke}" stroke-width="0.85"/>
</svg>`;
}

// ---------- Renderer / Scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d12);
scene.fog = new THREE.FogExp2(0x0b0d12, 0.12);

const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 40);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;
pmrem.dispose();

const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
keyLight.position.set(3.5, 6.5, 4);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.00025;
keyLight.shadow.normalBias = 0.02;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 20;
keyLight.shadow.camera.left = -6;
keyLight.shadow.camera.right = 6;
keyLight.shadow.camera.top = 6;
keyLight.shadow.camera.bottom = -6;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x7fa0ff, 0.55);
rimLight.position.set(-4, 2.5, -3);
scene.add(rimLight);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.18);
scene.add(ambientLight);

const pointLight = new THREE.PointLight(0xffe2a8, 6, 8, 2);
pointLight.position.set(0, 1.6, 1.5);
scene.add(pointLight);

let stageEnv: StageEnvironment | null = null;

// ---------- Layout ----------
/** チュートリアル (旧スケール: 手の全長 ≈ 4.2) */
const GRID_SPACING_X = 3.6;
const GRID_SPACING_Y = 3.5;
/** 正規化後 0.20m → 旧 4.2 に戻す倍率 */
const TUTORIAL_HAND_SCALE = 4.2 / 0.2;

function layoutFor(count: number): { cols: number; rows: number } {
  if (count <= 4) return { cols: 2, rows: 2 };
  if (count <= 6) return { cols: 3, rows: 2 };
  if (count <= 8) return { cols: 4, rows: 2 };
  if (count <= 9) return { cols: 3, rows: 3 };
  if (count <= 12) return { cols: 4, rows: 3 };
  return { cols: 5, rows: 3 };
}

/** scatter は実寸(1)、チュートリアルは旧サイズに拡大 */
function handBaseScale(_count: number, scatter: boolean): number {
  return scatter ? 1 : TUTORIAL_HAND_SCALE;
}

function slotPosition(index: number, count: number): THREE.Vector3 {
  const { cols, rows } = layoutFor(count);
  const col = index % cols;
  const row = Math.floor(index / cols);
  return new THREE.Vector3(
    (col - (cols - 1) / 2) * GRID_SPACING_X,
    ((rows - 1) / 2 - row) * GRID_SPACING_Y - 0.45,
    0,
  );
}

interface PlacedHandSlot {
  position: THREE.Vector3;
  pose: "up" | "free";
}

/** あらかじめ決めたスロットへ、重ならないよう配置 (微小ジッタのみ) */
function stageHandPlacements(count: number): PlacedHandSlot[] {
  const slots = stageEnv?.handSlots ?? [];
  if (!slots.length) {
    return Array.from({ length: count }, (_, i) => ({
      position: slotPosition(i, count),
      pose: "free" as const,
    }));
  }

  const shuffled = shuffleInPlace(
    slots.map((s) => ({ position: s.position.clone(), pose: s.pose })),
  );
  const obstacles = stageEnv?.obstacles ?? [];
  const handRadius = 0.09;
  const placements: PlacedHandSlot[] = [];
  for (let i = 0; i < count; i++) {
    const a = shuffled[i % shuffled.length];
    const lane = Math.floor(i / shuffled.length);
    const position = new THREE.Vector3(
      a.position.x + (Math.random() - 0.5) * 0.03 + lane * 0.06,
      a.position.y + (Math.random() - 0.5) * 0.015,
      a.position.z + (Math.random() - 0.5) * 0.03,
    );
    pushOutOfObstacles(position, obstacles, handRadius);
    placements.push({ position, pose: a.pose });
  }
  return placements;
}

function clearStageEnvironment(): void {
  if (!stageEnv) return;
  scene.remove(stageEnv.root);
  stageEnv.dispose();
  stageEnv = null;
}

function setupStageEnvironment(stage: StageConfig): void {
  clearStageEnvironment();
  stageEnv = createStageEnvironment(stage.id);
  if (stageEnv) scene.add(stageEnv.root);
}

function applyStageLighting(stage: StageConfig): void {
  const fogColor = new THREE.Color(stage.background);
  if (stage.id.startsWith("izakaya")) {
    keyLight.color.set(0xffc090);
    keyLight.intensity = 1.6;
    keyLight.position.set(2.2, 4.5, 2.5);
    rimLight.color.set(0xff7040);
    rimLight.intensity = 0.35;
    rimLight.position.set(-2.5, 2.2, -3);
    ambientLight.color.set(0xffd8b0);
    ambientLight.intensity = 0.2;
    pointLight.color.set(0xffb070);
    pointLight.intensity = 3.5;
    pointLight.distance = 7;
    scene.environmentIntensity = 0.55;
    renderer.toneMappingExposure = 0.9;
    scene.fog = new THREE.FogExp2(fogColor, 0.14);
  } else if (stage.id.startsWith("train")) {
    keyLight.color.set(0xe8eef8);
    keyLight.intensity = 2.0;
    keyLight.position.set(1.5, 5, 3);
    rimLight.color.set(0x8aa8d8);
    rimLight.intensity = 0.5;
    rimLight.position.set(-3, 2.5, -2);
    ambientLight.color.set(0xd0d8e8);
    ambientLight.intensity = 0.22;
    pointLight.color.set(0xdde6f5);
    pointLight.intensity = 4.5;
    pointLight.distance = 8;
    pointLight.position.set(0, 2.0, -2.8);
    scene.environmentIntensity = 0.8;
    renderer.toneMappingExposure = 1.0;
    scene.fog = new THREE.FogExp2(fogColor, 0.06);
  } else {
    // チュートリアル: 明るめ・フォグなし (旧見た目)
    keyLight.color.set(0xfff1dc);
    keyLight.intensity = 1.6;
    keyLight.position.set(5, 8, 8);
    rimLight.color.set(0x7fa0ff);
    rimLight.intensity = 0.8;
    rimLight.position.set(-6, 2, -4);
    ambientLight.color.set(0xffffff);
    ambientLight.intensity = 0.15;
    pointLight.color.set(0xffe2a8);
    pointLight.intensity = 60;
    pointLight.distance = 0;
    scene.environmentIntensity = 0.55;
    renderer.toneMappingExposure = 1.0;
    scene.fog = null;
  }
  keyLight.shadow.camera.updateProjectionMatrix();
}

// ---------- Stand positions (＜＞∧∨) + look (drag) + FOV zoom ----------
let lookEnabled = false;
/** 水平軌道インデックス (0=正面、＜＞で一周) */
let standH = 0;
/** 0=斜め上 1=通常 2=斜め下 */
let standV = 1;
const standPos = new THREE.Vector3(0, 1.55, -0.7);
const targetStandPos = new THREE.Vector3(0, 1.55, -0.7);
let standMoveAnim: {
  from: THREE.Vector3;
  to: THREE.Vector3;
  fromYaw: number;
  toYaw: number;
  fromPitch: number;
  toPitch: number;
  start: number;
} | null = null;
/** 立ち位置が決める「正面」向き */
let baseYaw = 0;
let basePitch = 0;
/** ドラッグによる微調整 */
let yawOffset = 0;
let pitchOffset = 0;
let lookYaw = 0;
let lookPitch = 0;
let targetYaw = 0;
let targetPitch = 0;
const lookEuler = new THREE.Euler(0, 0, 0, "YXZ");
const lookDir = new THREE.Vector3();
let exploreFov = EXPLORE_FOV_DEFAULT;
/** ミニマップ用のワールド範囲 (メートル) */
const CAM_BOUNDS = {
  x: 2.2,
  yMin: 0,
  yMax: 2.2,
  zMin: -6.5,
  zMax: 1.2,
};

interface StandPose {
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
}

/** 角度差を (-π, π] に正規化 (裏側付近の遠回り防止) */
function shortestAngleDelta(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** 正面を index 0 とし、XZ を一周する立ち位置 */
function getOrbitXZ(index: number): { x: number; z: number } {
  if (standPath && standPath.length > 0) {
    const p = standPath[index % standPath.length];
    return { x: p.x, z: p.z };
  }
  const angle = (index / ORBIT_COUNT) * Math.PI * 2;
  return {
    x: SCENE_FOCUS.x + orbitRadius * Math.sin(angle),
    z: SCENE_FOCUS.z + orbitRadius * Math.cos(angle),
  };
}

function getStandPose(h: number, v: number): StandPose {
  const horiz = getOrbitXZ(h);
  const vert = STAND_V[v];
  const position = new THREE.Vector3(horiz.x, vert.y, horiz.z);

  lookDir.copy(SCENE_FOCUS).sub(position).normalize();
  return {
    position,
    yaw: Math.atan2(-lookDir.x, -lookDir.z),
    pitch: Math.asin(THREE.MathUtils.clamp(lookDir.y, -1, 1)) + vert.pitchBias,
  };
}

function syncLookTargets(): void {
  yawOffset = THREE.MathUtils.clamp(yawOffset, -LOOK_FINE_YAW, LOOK_FINE_YAW);
  pitchOffset = THREE.MathUtils.clamp(pitchOffset, -LOOK_FINE_PITCH, LOOK_FINE_PITCH);
  targetYaw = baseYaw + yawOffset;
  targetPitch = basePitch + pitchOffset;
}

function updateLookTurnButtons(): void {
  // 水平は一周できるので常に表示
  lookLeftBtn.classList.remove("hidden");
  lookRightBtn.classList.remove("hidden");
  lookUpBtn.classList.toggle("hidden", standV <= 0);
  lookDownBtn.classList.toggle("hidden", standV >= STAND_V.length - 1);
}

function applyStandPose(animate: boolean): void {
  const pose = getStandPose(standH, standV);
  targetStandPos.copy(pose.position);
  // 現在の向きから最短でつながるよう unwrap（±π またぎ対策）
  baseYaw = lookYaw + shortestAngleDelta(lookYaw, pose.yaw);
  basePitch = pose.pitch;
  yawOffset = 0;
  pitchOffset = 0;
  syncLookTargets();

  if (animate) {
    standMoveAnim = {
      from: standPos.clone(),
      to: targetStandPos.clone(),
      fromYaw: lookYaw,
      toYaw: targetYaw,
      fromPitch: lookPitch,
      toPitch: targetPitch,
      start: performance.now(),
    };
  } else {
    standMoveAnim = null;
    standPos.copy(targetStandPos);
    lookYaw = targetYaw;
    lookPitch = targetPitch;
  }
  updateLookTurnButtons();
}

function applyLookCamera(now: number, immediate = false): void {
  if (!lookEnabled) return;

  if (immediate) {
    standMoveAnim = null;
    standPos.copy(targetStandPos);
    lookYaw = targetYaw;
    lookPitch = targetPitch;
  } else if (standMoveAnim) {
    const u = THREE.MathUtils.clamp((now - standMoveAnim.start) / STAND_MOVE_DURATION_MS, 0, 1);
    const e = 1 - (1 - u) ** 3;
    const anim = standMoveAnim;
    standPos.lerpVectors(anim.from, anim.to, e);
    // 位置と同じイージングで最短角を補間 → 各ステップ均等
    lookYaw = anim.fromYaw + shortestAngleDelta(anim.fromYaw, anim.toYaw) * e;
    lookPitch = anim.fromPitch + (anim.toPitch - anim.fromPitch) * e;
    if (u >= 1) {
      lookYaw = anim.toYaw;
      lookPitch = anim.toPitch;
      standMoveAnim = null;
    }
  } else {
    standPos.lerp(targetStandPos, 0.28);
    lookYaw += shortestAngleDelta(lookYaw, targetYaw) * 0.28;
    lookPitch += (targetPitch - lookPitch) * 0.28;
  }

  camera.position.copy(standPos);
  lookEuler.set(lookPitch, lookYaw, 0);
  camera.quaternion.setFromEuler(lookEuler);
}

function lookTowardWorldPoint(point: THREE.Vector3): void {
  lookDir.copy(point).sub(camera.position).normalize();
  const desiredYaw = Math.atan2(-lookDir.x, -lookDir.z);
  const desiredPitch = Math.asin(THREE.MathUtils.clamp(lookDir.y, -1, 1));
  yawOffset = THREE.MathUtils.clamp(
    shortestAngleDelta(baseYaw, desiredYaw),
    -LOOK_FINE_YAW,
    LOOK_FINE_YAW,
  );
  pitchOffset = THREE.MathUtils.clamp(desiredPitch - basePitch, -LOOK_FINE_PITCH, LOOK_FINE_PITCH);
  syncLookTargets();
}

/** ドラッグ: 今の立ち位置から首を振る */
function lookByDrag(dx: number, dy: number, fromTouch = false): void {
  // ズームイン時は同じピクセルでも画面が大きく動くので FOV 比で抑える（タッチのみ）
  const base = fromTouch ? LOOK_SENSITIVITY_TOUCH : LOOK_SENSITIVITY;
  const zoomScale = fromTouch ? exploreFov / EXPLORE_FOV_DEFAULT : 1;
  const sens = base * zoomScale;
  yawOffset += dx * sens;
  pitchOffset += dy * sens;
  syncLookTargets();
}

/** ＜＞∧∨: 立ち位置をまわり込み / 斜め上下へ移動 */
function shiftStand(axis: "h" | "v", delta: -1 | 1): void {
  if (!lookEnabled) return;
  if (axis === "h") {
    const n = standPath?.length || ORBIT_COUNT;
    standH = (standH + delta + n) % n;
  } else {
    const next = standV + delta;
    if (next < 0 || next >= STAND_V.length) return;
    standV = next;
  }
  applyStandPose(true);
}

/** FOV のみ変化させてズーム */
function zoomExplore(deltaFov: number): void {
  if (!lookEnabled) return;
  exploreFov = THREE.MathUtils.clamp(exploreFov + deltaFov, EXPLORE_FOV_MIN, EXPLORE_FOV_MAX);
  camera.fov = exploreFov;
  camera.updateProjectionMatrix();
}

function setupGridCamera(handCount: number): void {
  lookEnabled = false;
  standPath = null;
  camera.fov = 45;
  camera.near = 0.1;
  camera.far = 100;

  const { cols, rows } = layoutFor(handCount);
  const boardW = cols * GRID_SPACING_X + 1.2;
  const boardH = rows * GRID_SPACING_Y + 3.2;
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const distForHeight = boardH / 2 / tan;
  const distForWidth = boardW / 2 / (tan * camera.aspect);
  camera.position.set(0, 0, Math.max(distForHeight, distForWidth));
  camera.quaternion.identity();
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  exploreUi.classList.add("hidden");
  lookTurnUi.classList.add("hidden");
}

function setupScatterCamera(): void {
  lookEnabled = true;
  standH = 0; // 正面
  standV = 1;
  if (stageEnv) {
    SCENE_FOCUS.copy(stageEnv.focus);
    orbitRadius = stageEnv.orbitRadius;
    standPath = stageEnv.standPath ?? null;
    // 電車は車内高さに目線を合わせる (focus.y が通路中央の高さ)
    if (stageEnv.mood === "train") {
      const base = Math.max(0.22, stageEnv.focus.y);
      STAND_V = [
        { y: base + 0.1, pitchBias: THREE.MathUtils.degToRad(-8) },
        { y: base, pitchBias: 0 },
        { y: Math.max(0.14, base - 0.08), pitchBias: THREE.MathUtils.degToRad(6) },
      ];
    } else {
      STAND_V = STAND_V_DEFAULT;
    }
  } else {
    standPath = null;
    STAND_V = STAND_V_DEFAULT;
  }
  exploreFov = EXPLORE_FOV_DEFAULT;
  camera.fov = exploreFov;
  camera.near = 0.05;
  camera.far = 40;
  applyStandPose(false);
  applyLookCamera(performance.now(), true);
  camera.updateProjectionMatrix();
  exploreUi.classList.remove("hidden");
  lookTurnUi.classList.remove("hidden");
}

function resizeRenderer(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function fitCameraForStage(stage: StageConfig): void {
  resizeRenderer();
  if (stage.scatter) setupScatterCamera();
  else setupGridCamera(stage.handCount);
}

window.addEventListener("resize", () => {
  const stage = STAGES[stageIndex] ?? STAGES[0];
  fitCameraForStage(stage);
});

// ---------- Game state ----------
interface Round {
  hands: HandData[];
  startedAt: number;
  foundCount: number;
  marriedTotal: number;
}

let phase: Phase = "loading";
let stageIndex = 0;
let lives = MAX_LIVES;
let round: Round | null = null;
let stageStartedAt = 0;
let stageDeadline = 0;
let locked = false;
let stepTimer: number | undefined;
let lastTickSecond = -1;
let nextAmbientAt = 0;
const stageOutcomes: (StageOutcome | undefined)[] = [];
/** クリア／ゲームオーバー時にタイマー表示を固定 */
let frozenTimer: { remainMs: number; ratio: number } | null = null;
const handLookup = new Map<THREE.Object3D, HandData>();
const projected = new THREE.Vector3();

function freezeTimerAt(now = performance.now()): void {
  const stage = currentStage();
  if (stage.timeLimitSec <= 0 || stageDeadline <= 0) {
    frozenTimer = { remainMs: stage.timeLimitSec * 1000, ratio: 1 };
    return;
  }
  const remainMs = Math.max(0, stageDeadline - now);
  frozenTimer = {
    remainMs,
    ratio: THREE.MathUtils.clamp(remainMs / (stage.timeLimitSec * 1000), 0, 1),
  };
}

function currentStage(): StageConfig {
  return STAGES[stageIndex];
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffleInPlace<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function randomSide(): Side {
  return Math.random() < 0.5 ? "left" : "right";
}

function decoyFingers(side: Side, level: StageConfig["decoyLevel"]): FingerName[] {
  if (level === "light") return ["ring"];

  const primary: FingerName =
    side === "right" ? "ring" : pick(FINGER_NAMES.filter((f) => f !== "ring"));

  if (level === "normal") return [primary];

  const extras = FINGER_NAMES.filter((f) => f !== primary);
  const extraCount = Math.random() < 0.6 ? 2 : 1;
  const chosen = shuffleInPlace([...extras]).slice(0, extraCount);
  return [primary, ...chosen];
}

function formatSeconds(sec: number): string {
  return t("ui.seconds", { sec: sec.toFixed(1) });
}

function setMessage(text: string, kind: "hint" | "correct" | "wrong"): void {
  messageEl.textContent = text;
  messageEl.className = kind;
}

function updateLivesUi(): void {
  const rings = Array.from({ length: MAX_LIVES }, (_, i) => {
    const filled = i < lives;
    const cls = filled ? "life-ring" : "life-ring empty";
    return `<span class="${cls}">${lifeRingSvg(filled)}</span>`;
  }).join("");
  livesEl.innerHTML = `<span class="life-label">${t("ui.lives")}</span>${rings}`;
  livesEl.setAttribute("aria-label", t("ui.lives"));
}

function updateStageUi(): void {
  const stage = currentStage();
  stageProgressEl.textContent = t("ui.stageProgress", {
    current: stageIndex + 1,
    total: STAGES.length,
  });
  stageLabelEl.textContent = stageName(stage);
}

function updateFoundUi(): void {
  if (!round) {
    foundStatusEl.textContent = t("ui.foundDash");
    return;
  }
  foundStatusEl.textContent = t("ui.found", {
    found: round.foundCount,
    total: round.marriedTotal,
  });
}

function updateTimerUi(now: number): void {
  const stage = currentStage();
  if (stage.timeLimitSec <= 0) {
    timerEl.textContent = t("ui.timerNone");
    timerEl.classList.remove("urgent");
    timerBarTrack.classList.remove("urgent", "empty");
    timerBarFill.style.transform = "scaleX(1)";
    return;
  }

  // クリア／ゲームオーバー後はバーを止める
  if ((phase === "stageclear" || phase === "gameover") && frozenTimer) {
    const remainCeil = Math.ceil(frozenTimer.remainMs / 1000);
    const urgent = frozenTimer.remainMs / 1000 <= 10;
    timerEl.textContent = t("ui.timerRemain", { sec: remainCeil });
    timerEl.classList.toggle("urgent", urgent);
    timerBarTrack.classList.toggle("urgent", urgent);
    timerBarTrack.classList.toggle("empty", frozenTimer.ratio <= 0);
    timerBarFill.style.transform = `scaleX(${frozenTimer.ratio})`;
    return;
  }

  // スタート前は満タン表示
  if (phase === "ready" || stageDeadline <= 0) {
    timerEl.textContent = t("ui.timerRemain", { sec: stage.timeLimitSec });
    timerEl.classList.remove("urgent");
    timerBarTrack.classList.remove("urgent", "empty");
    timerBarFill.style.transform = "scaleX(1)";
    return;
  }

  const remainMs = Math.max(0, stageDeadline - now);
  const remainSec = remainMs / 1000;
  const ratio = THREE.MathUtils.clamp(remainMs / (stage.timeLimitSec * 1000), 0, 1);
  const remainCeil = Math.ceil(remainSec);
  const urgent = remainSec <= 10;

  timerEl.textContent = t("ui.timerRemain", { sec: remainCeil });
  timerEl.classList.toggle("urgent", urgent);
  timerBarTrack.classList.toggle("urgent", urgent);
  timerBarTrack.classList.toggle("empty", ratio <= 0);
  timerBarFill.style.transform = `scaleX(${ratio})`;

  // 残り10秒以下で毎秒チック、5秒以下はより焦る音
  if (phase === "playing" && remainCeil > 0 && remainCeil <= 10 && remainCeil !== lastTickSecond) {
    lastTickSecond = remainCeil;
    playTimeTick(remainCeil <= 5);
  }
}

function showOverlay(
  title: string,
  detail: string,
  buttonLabel: string,
  withStageSelect: boolean,
  options?: {
    revealScene?: boolean;
    showShare?: boolean;
    showRetry?: boolean;
  },
): void {
  overlayTitleEl.textContent = title;
  overlayDetailEl.textContent = detail;
  retryButton.textContent = buttonLabel;
  overlayEl.classList.toggle("reveal", Boolean(options?.revealScene));
  shareButton.textContent = t("ui.share");
  shareButton.classList.toggle("hidden", !options?.showShare);
  // 通常の結果画面では「最初から」を出さない（ステージ選択で再開）
  retryButton.classList.toggle("hidden", !options?.showRetry);
  if (withStageSelect) {
    stageSelectEl.classList.remove("hidden");
    stageSelectEl.replaceChildren(
      ...STAGES.map((stage, index) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "stage-select-btn";
        const name = document.createElement("span");
        name.className = "stage-select-name";
        name.textContent = `${index + 1}. ${stageName(stage)}`;
        btn.appendChild(name);
        const outcome = stageOutcomes[index];
        if (outcome) {
          const status = document.createElement("span");
          status.className = "stage-select-status";
          if (outcome.kind !== "clear") status.classList.add("is-fail");
          status.textContent = t(`status.${outcome.kind}`);
          btn.appendChild(status);
        }
        btn.addEventListener("click", () => {
          unlockAudio();
          startFromStage(index);
        });
        return btn;
      }),
    );
  } else {
    stageSelectEl.classList.add("hidden");
    stageSelectEl.replaceChildren();
  }
  overlayEl.classList.remove("hidden");
  overlayEl.setAttribute("aria-hidden", "false");
}

function hideOverlay(): void {
  overlayEl.classList.add("hidden");
  overlayEl.classList.remove("reveal");
  overlayEl.setAttribute("aria-hidden", "true");
  stageSelectEl.classList.add("hidden");
  stageSelectEl.replaceChildren();
  shareButton.classList.add("hidden");
  retryButton.classList.add("hidden");
}

function currentSharePayload() {
  const stage = currentStage();
  const outcome = stageOutcomes[stageIndex];
  const exposedCount = round?.foundCount ?? (outcome?.kind === "clear" ? stage.marriedCount : 0);
  if (!outcome) {
    return {
      stageLabel: stageName(stage),
      statusLabel: t("status.clear"),
      isClear: false as const,
      exposedCount,
    };
  }
  if (outcome.kind === "clear") {
    return {
      stageLabel: stageName(stage),
      statusLabel: t("status.clear"),
      timeLabel: formatSeconds(outcome.timeSec),
      isClear: true as const,
      exposedCount: stage.marriedCount,
    };
  }
  return {
    stageLabel: stageName(stage),
    statusLabel: t(`status.${outcome.kind}`),
    isClear: false as const,
    exposedCount,
  };
}

function worldToScreen(world: THREE.Vector3): { x: number; y: number } {
  projected.copy(world).project(camera);
  return {
    x: (projected.x * 0.5 + 0.5) * window.innerWidth,
    y: (-projected.y * 0.5 + 0.5) * window.innerHeight,
  };
}

function handBubblePos(hand: HandData): { x: number; y: number } {
  hand.root.getWorldPosition(projected);
  const s = (hand.root.userData.baseScale as number) ?? 1;
  projected.y += Math.max(0.14, 0.28 * s);
  return worldToScreen(projected);
}

function scheduleAmbientSpeech(): void {
  nextAmbientAt = performance.now() + 7000 + Math.random() * 8000;
}

function maybeSpeakAmbient(now: number): void {
  if (phase !== "playing" || locked) return;
  if (now < nextAmbientAt) return;
  showSpeechBubble(
    pickAmbient(stageEnv?.mood ?? null),
    "ambient",
    window.innerWidth * (0.35 + Math.random() * 0.3),
    120,
  );
  scheduleAmbientSpeech();
}

function shakeHand(hand: HandData, durationMs = 520, amp = 0.22): void {
  hand.root.userData.shakeUntil = performance.now() + durationMs;
  hand.root.userData.shakeAmp = amp;
}

function clearRound(): void {
  clearRevealHalos();
  if (!round) return;
  for (const hand of round.hands) {
    hand.root.removeFromParent();
    handLookup.delete(hand.root);
    disposeHand(hand);
  }
  round = null;
}

function applyStageVisuals(stage: StageConfig): void {
  scene.background = new THREE.Color(stage.background);
  document.body.style.background = `#${stage.background.toString(16).padStart(6, "0")}`;
  applyStageLighting(stage);
  setupStageEnvironment(stage);
  fitCameraForStage(stage);
}

function markHandFound(hand: HandData): void {
  markHandDead(hand);
  const base = hand.root.userData.baseScale as number;
  hand.root.userData.foundScale = base * 0.92;
}

function worldToMinimap(x: number, z: number): { mx: number; my: number } {
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const mx = ((x + CAM_BOUNDS.x) / (CAM_BOUNDS.x * 2)) * w;
  // 視線の前方 (-Z / 奥) を上にする
  const my = ((z - CAM_BOUNDS.zMin) / (CAM_BOUNDS.zMax - CAM_BOUNDS.zMin)) * h;
  return { mx, my };
}

function drawMinimap(): void {
  if (!lookEnabled || !minimapCtx || !round) return;
  const ctx2 = minimapCtx;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  ctx2.clearRect(0, 0, w, h);
  ctx2.fillStyle = "#10141c";
  ctx2.fillRect(0, 0, w, h);
  ctx2.strokeStyle = "rgba(255,255,255,0.08)";
  ctx2.strokeRect(0.5, 0.5, w - 1, h - 1);

  for (const hand of round.hands) {
    hand.root.getWorldPosition(projected);
    const { mx, my } = worldToMinimap(projected.x, projected.z);
    ctx2.beginPath();
    ctx2.arc(mx, my, hand.found ? 3.5 : 4.2, 0, Math.PI * 2);
    ctx2.fillStyle = hand.found ? "rgba(150,155,170,0.7)" : "#ffd95a";
    ctx2.fill();
  }

  const { mx, my } = worldToMinimap(camera.position.x, camera.position.z);
  // カメラの向き (前方 -Z が上)
  lookDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const ang = Math.atan2(lookDir.x, -lookDir.z);
  ctx2.save();
  ctx2.translate(mx, my);
  ctx2.rotate(ang);
  ctx2.beginPath();
  ctx2.moveTo(0, -7);
  ctx2.lineTo(5, 6);
  ctx2.lineTo(0, 3.5);
  ctx2.lineTo(-5, 6);
  ctx2.closePath();
  ctx2.fillStyle = "#6ec8ff";
  ctx2.fill();
  ctx2.restore();
}

function setHandHover(hand: HandData | null, active: boolean): void {
  if (!hand || hand.found) return;
  const base = hand.root.userData.baseScale as number;
  hand.root.userData.hoverScale = active ? base * 1.06 : base;
  for (const ring of hand.rings) {
    if (!hand.found) ring.mesh.material.emissive.set(active ? 0x4a3300 : 0x000000);
  }
}

function startRound(): void {
  clearRound();
  locked = false;
  hovered = null;
  canvas.style.cursor = "default";

  const stage = currentStage();
  const count = stage.handCount;
  const marriedCount = Math.min(stage.marriedCount, count);
  const marriedSlots = new Set(
    shuffleInPlace([...Array(count).keys()]).slice(0, marriedCount),
  );
  const hands: HandData[] = [];
  const baseScale = handBaseScale(count, stage.scatter);
  const placements = stage.scatter ? stageHandPlacements(count) : null;
  const handParent = stageEnv?.contentRoot ?? scene;

  for (let i = 0; i < count; i++) {
    const hand = marriedSlots.has(i)
      ? createHand("left", ["ring"])
      : (() => {
          const side: Side = stage.decoyLevel === "light" ? "right" : randomSide();
          return createHand(side, decoyFingers(side, stage.decoyLevel));
        })();

    const placement = placements?.[i];
    if (placement?.pose === "up") orientHandUpward(hand.root);
    else randomizeOrientation(hand.root, stage.orientationChaos);
    hand.root.position.copy(placement?.position ?? slotPosition(i, count));
    hand.root.userData.basePosition = hand.root.position.clone();
    hand.root.userData.baseRotation = hand.root.rotation.clone();
    hand.root.userData.phase = Math.random() * Math.PI * 2;
    hand.root.userData.baseScale = baseScale;
    hand.root.userData.hoverScale = baseScale;
    hand.root.userData.foundScale = baseScale;
    hand.root.userData.shakeUntil = 0;
    hand.root.userData.shakeAmp = 0;
    hand.root.scale.setScalar(0.001);

    handParent.add(hand.root);
    handLookup.set(hand.root, hand);
    hands.push(hand);
  }

  round = {
    hands,
    startedAt: performance.now(),
    foundCount: 0,
    marriedTotal: marriedCount,
  };
  setMessage(marriedHint(stage.marriedCount), "hint");
  updateFoundUi();
}

function setStageStartVisible(visible: boolean): void {
  if (visible) {
    const stage = currentStage();
    stageStartNameEl.textContent = stageName(stage);
  }
  stageStartWrap.classList.toggle("hidden", !visible);
  stageStartWrap.setAttribute("aria-hidden", visible ? "false" : "true");
  prestartVeil.classList.toggle("hidden", !visible);
  prestartVeil.setAttribute("aria-hidden", visible ? "false" : "true");
}

function setHandsConcealed(concealed: boolean): void {
  if (!round) return;
  for (const hand of round.hands) {
    hand.root.visible = !concealed;
  }
}

/** ステージ配置後、スタート押下待ち */
function enterReadyState(): void {
  phase = "ready";
  locked = true;
  stageDeadline = 0;
  lastTickSecond = -1;
  setHandsConcealed(true);
  setRetireVisible(true);
  setStageStartVisible(true);
  updateTimerUi(performance.now());
  canvas.style.cursor = lookEnabled ? "grab" : "default";
}

function syncMuteButton(): void {
  const muted = isAudioMuted();
  muteButton.setAttribute("aria-pressed", muted ? "true" : "false");
  muteButton.setAttribute("aria-label", muted ? t("mute.off") : t("mute.on"));
}

function setChromeMenuOpen(open: boolean): void {
  chromeMenu.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", open ? "true" : "false");
  if (!open) {
    langDropdown.classList.add("hidden");
    langButton.setAttribute("aria-expanded", "false");
  }
}

function applyStaticI18n(): void {
  document.title = t("meta.title");
  howtoLink.textContent = t("nav.howto");
  menuButton.setAttribute("aria-label", t("nav.menu"));
  langButton.setAttribute("aria-label", t("nav.lang"));
  stageStartButton.textContent = t("ui.start");
  retireButton.textContent = t("ui.retire");
  shareButton.textContent = t("ui.share");
  openingTitle.textContent = t("opening.title");
  document.querySelectorAll<HTMLImageElement>("img.brand-icon").forEach((img) => {
    img.src = `${import.meta.env.BASE_URL}app-icon.png`;
  });
  const subtitle = t("opening.subtitle");
  openingSubtitle.textContent = subtitle;
  openingSubtitle.classList.toggle("hidden", !subtitle || getLang() === "zh");
  openingLead.textContent = t("opening.lead");
  openingHow1.textContent = t("opening.how1");
  openingHow2.textContent = t("opening.how2");
  openingHow3.textContent = t("opening.how3");
  openingStartBtn.textContent = t("opening.start");
  endingTitle.textContent = t("ending.title");
  endingMessage.textContent = t("ending.message");
  endingAgainBtn.textContent = t("ending.again");
  endingOpeningBtn.textContent = t("ending.opening");
  endingCreditsTitle.textContent = t("ending.credits");
  footerPrivacy.textContent = t("footer.privacy");
  footerPrivacy.href = PRIVACY_POLICY_URL;
  footerContact.textContent = t("footer.contact");
  footerWorks.textContent = t("footer.works");
  footerCopyright.textContent = t("footer.copyright");
  langDropdown.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((btn) => {
    const lang = btn.dataset.lang as LangSetting;
    btn.textContent = t(`nav.lang.${lang}`);
    btn.setAttribute("aria-selected", lang === getLangSetting() ? "true" : "false");
  });
  syncMuteButton();
  if (phase !== "opening" && phase !== "ending" && phase !== "loading") {
    updateStageUi();
    updateLivesUi();
    updateFoundUi();
    updateTimerUi(performance.now());
    if (round) setMessage(marriedHint(currentStage().marriedCount), "hint");
    if (!stageStartWrap.classList.contains("hidden")) {
      stageStartNameEl.textContent = stageName(currentStage());
    }
  }
}

function setupLangMenu(): void {
  menuButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const open = menuButton.getAttribute("aria-expanded") === "true";
    setChromeMenuOpen(!open);
  });
  chromeMenu.addEventListener("click", (event) => {
    event.stopPropagation();
  });
  langButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const open = !langDropdown.classList.contains("hidden");
    langDropdown.classList.toggle("hidden", open);
    langButton.setAttribute("aria-expanded", open ? "false" : "true");
  });
  langDropdown.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      setLangSetting(btn.dataset.lang as LangSetting);
      langDropdown.classList.add("hidden");
      langButton.setAttribute("aria-expanded", "false");
    });
  });
  document.addEventListener("click", () => {
    setChromeMenuOpen(false);
  });
}

function startStageAmbientForCurrent(): void {
  const stage = currentStage();
  if (stage.id.startsWith("train")) setStageAmbient("train");
  else if (stage.id.startsWith("izakaya")) setStageAmbient("izakaya");
  else setStageAmbient("none");
}

function confirmStageStart(): void {
  if (phase !== "ready") return;
  const stage = currentStage();
  unlockAudio();
  startStageAmbientForCurrent();
  phase = "playing";
  locked = false;
  stageStartedAt = performance.now();
  stageDeadline = stage.timeLimitSec > 0 ? stageStartedAt + stage.timeLimitSec * 1000 : 0;
  lastTickSecond = -1;
  if (round) round.startedAt = stageStartedAt;
  setHandsConcealed(false);
  setStageStartVisible(false);
  setRetireVisible(true);
  clearSpeechBubbles();
  scheduleAmbientSpeech();
  updateTimerUi(performance.now());
  canvas.style.cursor = lookEnabled ? "grab" : "default";
}

function beginStage(index: number): void {
  stageIndex = index;
  const stage = currentStage();
  // 環境差し替え前に手を外す (contentRoot 親子関係のため)
  clearRound();
  frozenTimer = null;
  hideOpening();
  hideEnding();
  hideOverlay();
  setHudVisible(true);
  setStageStartVisible(false);
  applyStageVisuals(stage);
  updateStageUi();
  updateLivesUi();

  clearSpeechBubbles();
  stopWeddingMarch();
  stopStageAmbient();
  startRound();
  enterReadyState();
}

/**
 * 新規プレイ／ステージ選択。
 * オープニングからの初回チュートリアルだけ広告なし (skipAd)。
 */
function startFromStage(index: number, options?: { skipAd?: boolean }): void {
  window.clearTimeout(stepTimer);
  hideOverlay();
  clearSpeechBubbles();
  stopWeddingMarch();
  stopStageAmbient();
  const start = () => {
    lives = MAX_LIVES;
    // 選んだステージ以降の記録だけリセット
    stageOutcomes.length = Math.min(stageOutcomes.length, index);
    beginStage(index);
  };
  if (options?.skipAd) {
    start();
    return;
  }
  showInterstitial(`start_stage_${index}`, start);
}

function setHudVisible(visible: boolean): void {
  hudEl.classList.toggle("hidden", !visible);
}

function showOpening(): void {
  phase = "opening";
  locked = true;
  setHudVisible(false);
  setStageStartVisible(false);
  setRetireVisible(false);
  hideOverlay();
  endingScreen.classList.add("hidden");
  endingScreen.setAttribute("aria-hidden", "true");
  openingScreen.classList.remove("hidden");
  lookTurnUi.classList.add("hidden");
  exploreUi.classList.add("hidden");
  clearSpeechBubbles();
  stopStageAmbient();
  stopWeddingMarch();
  applyStaticI18n();
}

function hideOpening(): void {
  openingScreen.classList.add("hidden");
}

function showEnding(): void {
  phase = "ending";
  locked = true;
  setHudVisible(false);
  setStageStartVisible(false);
  setRetireVisible(false);
  hideOverlay();
  lookTurnUi.classList.add("hidden");
  exploreUi.classList.add("hidden");
  clearSpeechBubbles();
  stopStageAmbient();
  playWeddingMarch();
  endingMessage.textContent = t("ending.message");
  endingTitle.textContent = t("ending.title");
  endingAgainBtn.textContent = t("ending.again");
  endingOpeningBtn.textContent = t("ending.opening");
  endingScreen.classList.remove("hidden");
  endingScreen.setAttribute("aria-hidden", "false");
}

function hideEnding(): void {
  endingScreen.classList.add("hidden");
  endingScreen.setAttribute("aria-hidden", "true");
}

function startGame(): void {
  lives = MAX_LIVES;
  stageOutcomes.length = 0;
  clearRound();
  stopStageAmbient();
  stopWeddingMarch();
  showOpening();
}

function schedule(fn: () => void): void {
  window.clearTimeout(stepTimer);
  stepTimer = window.setTimeout(fn, NEXT_STEP_DELAY_MS);
}

const revealHalos: THREE.Object3D[] = [];

function clearRevealHalos(): void {
  for (const halo of revealHalos) {
    halo.removeFromParent();
    const mesh = halo as THREE.Mesh;
    mesh.geometry?.dispose();
    if (mesh.material instanceof THREE.Material) mesh.material.dispose();
  }
  revealHalos.length = 0;
}

function addRevealHalo(hand: HandData): void {
  // ローカル半径は手スケールで割る (チュートリアルは拡大されているため)
  const scale = Math.max(0.001, (hand.root.userData.baseScale as number) ?? 1);
  const worldRadius = 0.1;
  const radius = worldRadius / scale;
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * 0.085, 10, 48),
    new THREE.MeshBasicMaterial({
      color: 0xffd24a,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.renderOrder = 10;
  hand.root.add(halo);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.16, radius * 0.035, 8, 48),
    new THREE.MeshBasicMaterial({
      color: 0xfff1a8,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.renderOrder = 11;
  hand.root.add(ring);

  revealHalos.push(halo, ring);
}

/** テクスチャ・頂点色込みで見た目をグレースケールにする */
function applyGrayscaleMaterial(mat: THREE.Material): void {
  if (mat.userData.grayscaleApplied) return;
  mat.userData.grayscaleApplied = true;

  const std = mat as THREE.MeshStandardMaterial;
  if (std.color) {
    const c = std.color;
    const g = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
    c.setRGB(g, g, g);
  }
  if (std.emissive) {
    const e = std.emissive;
    const eg = e.r * 0.299 + e.g * 0.587 + e.b * 0.114;
    e.setRGB(eg * 0.2, eg * 0.2, eg * 0.2);
  }
  if (typeof std.metalness === "number") std.metalness *= 0.2;
  if (typeof std.roughness === "number") std.roughness = Math.min(1, std.roughness + 0.25);

  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => `${prevKey?.() ?? mat.uuid}-grayscale`;

  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer);
    // カバン等は頂点色が color_fragment で後乗せされるので、
    // map 直後ではなく color 適用後 / 最終 outgoingLight で落とす
    if (shader.fragmentShader.includes("#include <color_fragment>")) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));`,
      );
    } else if (shader.fragmentShader.includes("#include <map_fragment>")) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
         diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));`,
      );
    }
    if (shader.fragmentShader.includes("#include <emissivemap_fragment>")) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
         totalEmissiveRadiance = vec3(dot(totalEmissiveRadiance, vec3(0.299, 0.587, 0.114))) * 0.35;`,
      );
    }
    if (shader.fragmentShader.includes("#include <opaque_fragment>")) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `outgoingLight = vec3(dot(outgoingLight, vec3(0.299, 0.587, 0.114)));
         #include <opaque_fragment>`,
      );
    }
  };
  mat.needsUpdate = true;
}

/** 正解表示時: ビール・スマホ等の小物もグレースケール化 (手は除外) */
function grayscaleEnvironmentProps(): void {
  if (!stageEnv || !round) return;
  const handRoots = new Set(round.hands.map((h) => h.root));
  const underHand = (obj: THREE.Object3D): boolean => {
    let p: THREE.Object3D | null = obj;
    while (p) {
      if (handRoots.has(p as THREE.Group)) return true;
      p = p.parent;
    }
    return false;
  };

  stageEnv.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || underHand(obj)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const next: THREE.Material[] = [];
    for (const mat of mats) {
      if (!mat) continue;
      // 共有マテリアルは複製してからグレー化 (次ラウンドへ汚染しない)
      let target = mat;
      if (mat.userData.shared || mat.userData.fromPropTemplate) {
        target = mat.clone();
        target.userData.shared = false;
        target.userData.fromPropTemplate = false;
      }
      applyGrayscaleMaterial(target);
      next.push(target);
    }
    if (Array.isArray(obj.material)) obj.material = next;
    else if (next[0]) obj.material = next[0];
  });
}

/** 独身者をシースルー、既婚者を丸囲み＋強調。小物もグレーに */
function revealMarriedHands(): { total: number; missed: number } {
  if (!round) return { total: 0, missed: 0 };
  clearRevealHalos();
  grayscaleEnvironmentProps();
  let missed = 0;
  for (const hand of round.hands) {
    if (hand.isMarried) {
      if (!hand.found) missed += 1;
      markHandRevealCorrect(hand);
      addRevealHalo(hand);
    } else {
      markHandGhost(hand);
    }
  }
  return { total: round.marriedTotal, missed };
}

function buildRevealDetail(_reason: "lives" | "time" | "retire"): string {
  // 正解リング表示のため呼ぶ。発見数の文言は出さない
  revealMarriedHands();
  return "";
}

function setRetireVisible(visible: boolean): void {
  retireButton.classList.toggle("hidden", !visible);
}

function gameOver(reason: "lives" | "time" | "retire"): void {
  phase = "gameover";
  locked = true;
  window.clearTimeout(stepTimer);
  canvas.style.cursor = "default";
  setHandHover(hovered, false);
  hovered = null;
  setStageStartVisible(false);
  setRetireVisible(false);
  stageOutcomes[stageIndex] = { kind: reason };
  if (reason === "time") playTimeout();
  else if (reason !== "retire") playWrong();
  const detail = buildRevealDetail(reason);
  // 結果画面でもヒント（既婚者：N人）は残す
  setMessage(marriedHint(currentStage().marriedCount), "hint");
  updateFoundUi();
  freezeTimerAt();
  updateTimerUi(performance.now());
  const title =
    reason === "time" ? t("ui.timeUp") : reason === "retire" ? t("ui.retired") : t("ui.gameOver");
  showOverlay(title, detail, t("ui.retry"), true, {
    revealScene: true,
    showShare: true,
  });
}

function retireGame(): void {
  if (phase !== "playing" && phase !== "resolving" && phase !== "ready") return;
  gameOver("retire");
}

function onStageCleared(clearTimeSec: number): void {
  phase = "stageclear";
  locked = true;
  setStageStartVisible(false);
  setRetireVisible(false);
  freezeTimerAt();
  updateTimerUi(performance.now());
  stageOutcomes[stageIndex] = { kind: "clear", timeSec: clearTimeSec };
  const stage = currentStage();
  const timeLabel = formatSeconds(clearTimeSec);
  playWeddingMarch();
  setMessage(
    t("ui.stageClearMsg", { name: stageName(stage), time: timeLabel }),
    "correct",
  );

  // 最終ステージは広告なしでエンディングへ
  if (stageIndex >= STAGES.length - 1) {
    schedule(() => showEnding());
    return;
  }

  // 次へはステージ一覧クリック（インタースティシャル必須）
  showOverlay(
    t("ui.clearTitle"),
    t("ui.stageClearMsg", { name: stageName(stage), time: timeLabel }),
    t("ui.retry"),
    true,
    {
      revealScene: true,
      showShare: true,
    },
  );
}

function onCorrect(hand: HandData): void {
  if (!round || hand.found) return;

  playSmack();
  shakeHand(hand);
  const bubble = handBubblePos(hand);
  showSpeechBubble(pickAccuse(), "accuse", bubble.x, bubble.y - 18, 1600);
  window.setTimeout(() => {
    const follow = handBubblePos(hand);
    showSpeechBubble(pickCorrectReply(), "reply-correct", follow.x, follow.y - 10, 2600);
    playCorrect();
  }, 650);

  markHandFound(hand);
  round.foundCount += 1;
  updateFoundUi();

  if (lookEnabled) lookTowardWorldPoint(hand.root.position);

  const remaining = round.marriedTotal - round.foundCount;
  if (remaining > 0) {
    setMessage(marriedHint(currentStage().marriedCount), "hint");
    return;
  }

  phase = "resolving";
  locked = true;
  setHandHover(hovered, false);
  hovered = null;
  const clearTimeSec = (performance.now() - stageStartedAt) / 1000;
  setMessage(marriedHint(currentStage().marriedCount), "hint");
  schedule(() => onStageCleared(clearTimeSec));
}

function onWrong(hand: HandData): void {
  if (!round) return;

  playWrong();
  shakeHand(hand, 280, 0.08);
  const bubble = handBubblePos(hand);
  showSpeechBubble(pickWrongReply(), "reply-wrong", bubble.x, bubble.y - 8, 2200);

  phase = "resolving";
  locked = true;
  lives = Math.max(0, lives - 1);
  updateLivesUi();

  for (const ring of hand.rings) {
    ring.mesh.material.emissive.set(0x770000);
  }

  if (lives <= 0) {
    schedule(() => gameOver("lives"));
    return;
  }

  schedule(() => {
    if (phase === "gameover") return;
    for (const ring of hand.rings) {
      ring.mesh.material.emissive.set(0x000000);
    }
    locked = false;
    phase = "playing";
    setMessage(marriedHint(currentStage().marriedCount), "hint");
  });
}

function answer(hand: HandData): void {
  if (phase !== "playing" || locked) return;
  if (hand.found) {
    setMessage(t("ui.alreadyFound"), "hint");
    return;
  }
  if (hand.isMarried) onCorrect(hand);
  else onWrong(hand);
}

// ---------- Pointer interaction ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hovered: HandData | null = null;

let pointerDown = false;
let dragging = false;
let dragMoved = false;
let lastPointerX = 0;
let lastPointerY = 0;
let downX = 0;
let downY = 0;
/** ピンチズーム用 */
const activePointers = new Map<number, { x: number; y: number }>();
let pinching = false;
let pinchStartDist = 0;
let pinchStartFov = EXPLORE_FOV_DEFAULT;

function updatePointer(event: PointerEvent | MouseEvent): void {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function pointerDistance(): number {
  const pts = [...activePointers.values()];
  if (pts.length < 2) return 0;
  return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
}

function pickHand(): HandData | null {
  if (!round) return null;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(
    round.hands.map((h) => h.root),
    true,
  );
  if (hits.length === 0) return null;

  let obj: THREE.Object3D | null = hits[0].object;
  while (obj) {
    const hand = handLookup.get(obj);
    if (hand) return hand;
    obj = obj.parent;
  }
  return null;
}

function updateHover(): void {
  if (phase !== "playing" || locked || dragging) {
    if (hovered) {
      setHandHover(hovered, false);
      hovered = null;
    }
    return;
  }
  const hit = pickHand();
  if (hit !== hovered) {
    if (hovered) setHandHover(hovered, false);
    hovered = hit && !hit.found ? hit : null;
    if (hovered) setHandHover(hovered, true);
  }
  canvas.style.cursor = hit ? "pointer" : lookEnabled ? "grab" : "default";
}

canvas.addEventListener("pointerdown", (event) => {
  unlockAudio();
  updatePointer(event);
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  canvas.setPointerCapture(event.pointerId);

  if (activePointers.size >= 2 && lookEnabled) {
    // 2本指: ピンチズーム開始 (首振りはしない)
    pinching = true;
    pointerDown = false;
    dragging = false;
    dragMoved = true; // ピンチ中の誤タップ防止
    pinchStartDist = pointerDistance();
    pinchStartFov = exploreFov;
    if (hovered) {
      setHandHover(hovered, false);
      hovered = null;
    }
    return;
  }

  pointerDown = true;
  dragging = false;
  dragMoved = false;
  pinching = false;
  downX = lastPointerX = event.clientX;
  downY = lastPointerY = event.clientY;
  if (lookEnabled) canvas.style.cursor = "grabbing";
});

canvas.addEventListener("pointermove", (event) => {
  updatePointer(event);
  if (activePointers.has(event.pointerId)) {
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }

  if (lookEnabled && (pinching || activePointers.size >= 2)) {
    pinching = true;
    dragMoved = true;
    const dist = pointerDistance();
    if (pinchStartDist > 0 && dist > 0) {
      const nextFov = pinchStartFov * (pinchStartDist / dist);
      exploreFov = THREE.MathUtils.clamp(nextFov, EXPLORE_FOV_MIN, EXPLORE_FOV_MAX);
      camera.fov = exploreFov;
      camera.updateProjectionMatrix();
    }
    return;
  }

  if (pointerDown && lookEnabled) {
    const dx = event.clientX - lastPointerX;
    const dy = event.clientY - lastPointerY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    if (Math.hypot(event.clientX - downX, event.clientY - downY) > CLICK_DRAG_THRESHOLD_PX) {
      dragging = true;
      dragMoved = true;
    }
    if (dragging) {
      lookByDrag(dx, dy, event.pointerType === "touch");
      if (hovered) {
        setHandHover(hovered, false);
        hovered = null;
      }
      canvas.style.cursor = "grabbing";
      return;
    }
  }

  if (!lookEnabled) {
    pointLight.position.set(pointer.x * 1.2, 1.2 + pointer.y * 0.8, 1.4);
  } else {
    lookDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
    pointLight.position.copy(camera.position).addScaledVector(lookDir, 1.2);
  }

  updateHover();
});

canvas.addEventListener("pointerup", (event) => {
  updatePointer(event);
  activePointers.delete(event.pointerId);
  try {
    canvas.releasePointerCapture(event.pointerId);
  } catch {
    /* already released */
  }

  if (activePointers.size < 2) {
    pinching = false;
    pinchStartDist = 0;
  }

  const wasDragging = dragMoved;
  const wasLookPointer = pointerDown;
  pointerDown = activePointers.size === 1 ? pointerDown : false;
  if (activePointers.size === 0) {
    pointerDown = false;
    dragging = false;
  }

  if (phase !== "playing" || locked) {
    canvas.style.cursor = lookEnabled ? "grab" : "default";
    return;
  }

  // ドラッグ / ピンチ後はクリック判定しない (5px未満のタップのみ選択)
  if (wasDragging || !wasLookPointer) {
    if (activePointers.size === 0) dragMoved = false;
    updateHover();
    return;
  }

  const hit = pickHand();
  if (hit) answer(hit);
  updateHover();
});

canvas.addEventListener("pointercancel", (event) => {
  activePointers.delete(event.pointerId);
  pointerDown = false;
  dragging = false;
  pinching = false;
  dragMoved = false;
});

canvas.addEventListener(
  "wheel",
  (event) => {
    if (!lookEnabled) return;
    event.preventDefault();
    unlockAudio();
    // 上スクロールでズームイン (FOV 縮小)
    zoomExplore(event.deltaY > 0 ? 4 : -4);
  },
  { passive: false },
);

function bindLookTurnButton(btn: HTMLButtonElement, axis: "h" | "v", delta: -1 | 1): void {
  const onTurn = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    unlockAudio();
    shiftStand(axis, delta);
  };
  // キャンバスへのポインタ伝播を防ぐ
  btn.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
  btn.addEventListener("pointerup", (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
  btn.addEventListener("click", onTurn);
}

bindLookTurnButton(lookLeftBtn, "h", -1);
bindLookTurnButton(lookRightBtn, "h", 1);
bindLookTurnButton(lookUpBtn, "v", -1);
bindLookTurnButton(lookDownBtn, "v", 1);

window.addEventListener("keydown", (event) => {
  if (!lookEnabled) return;
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    unlockAudio();
    shiftStand("h", -1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    unlockAudio();
    shiftStand("h", 1);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    unlockAudio();
    shiftStand("v", -1);
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    unlockAudio();
    shiftStand("v", 1);
  }
});

retryButton.addEventListener("click", () => {
  unlockAudio();
  startGame();
});

retireButton.addEventListener("click", () => {
  unlockAudio();
  retireGame();
});

stageStartButton.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  confirmStageStart();
});

muteButton.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  unlockAudio();
  toggleAudioMuted();
  syncMuteButton();
  syncAdSoundConfig();
});

shareButton.addEventListener("click", async (event) => {
  event.preventDefault();
  event.stopPropagation();
  unlockAudio();
  try {
    await shareStageResult(currentSharePayload());
    shareButton.textContent = t("ui.shareDone");
    window.setTimeout(() => {
      shareButton.textContent = t("ui.share");
    }, 1600);
  } catch {
    /* user cancelled or share failed */
  }
});

openingStartBtn.addEventListener("click", () => {
  unlockAudio();
  hideOpening();
  // 一番最初のチュートリアル前だけ広告なし
  startFromStage(0, { skipAd: true });
});

endingAgainBtn.addEventListener("click", () => {
  unlockAudio();
  hideEnding();
  startFromStage(0);
});

endingOpeningBtn.addEventListener("click", () => {
  unlockAudio();
  startGame();
});

initI18n();
initAds();
setupLangMenu();
applyStaticI18n();
onLangChange(applyStaticI18n);
syncMuteButton();
footerPrivacy.href = PRIVACY_POLICY_URL;

// ---------- Loop ----------
const POP_IN_MS = 450;

function animate(now: number): void {
  requestAnimationFrame(animate);

  stageEnv?.update(now);

  if (phase === "gameover" && revealHalos.length > 0) {
    const pulse = 0.92 + Math.sin(now * 0.006) * 0.1;
    for (const halo of revealHalos) halo.scale.setScalar(pulse);
  }

  if (lookEnabled) {
    applyLookCamera(now);
    drawMinimap();
  }

  if (phase === "playing" && stageDeadline > 0 && now >= stageDeadline) {
    gameOver("time");
  }

  if (phase === "ready" || phase === "playing" || phase === "resolving" || phase === "stageclear") {
    updateTimerUi(now);
  }

  maybeSpeakAmbient(now);

  if (round) {
    const elapsed = now - round.startedAt;
    const t = Math.min(elapsed / POP_IN_MS, 1);
    const pop = 1 - Math.pow(1 - t, 3);
    for (const hand of round.hands) {
      const { root } = hand;
      const base = root.userData.baseRotation as THREE.Euler;
      const basePos = root.userData.basePosition as THREE.Vector3;
      const phaseNoise = root.userData.phase as number;
      const shakeUntil = root.userData.shakeUntil as number;
      const shakeAmp = root.userData.shakeAmp as number;
      const targetScale = hand.found
        ? (root.userData.foundScale as number)
        : (root.userData.hoverScale as number);
      root.scale.setScalar(Math.max(pop * targetScale, 0.001));

      if (shakeUntil > now) {
        const falloff = (shakeUntil - now) / 520;
        const a = shakeAmp * falloff;
        root.position.set(
          basePos.x + (Math.random() - 0.5) * a * 2.4,
          basePos.y + (Math.random() - 0.5) * a * 1.6,
          basePos.z + (Math.random() - 0.5) * a * 1.2,
        );
        root.rotation.x = base.x + (Math.random() - 0.5) * a * 1.8;
        root.rotation.y = base.y + (Math.random() - 0.5) * a * 1.8;
        root.rotation.z = base.z + (Math.random() - 0.5) * a * 1.4;
      } else {
        root.position.copy(basePos);
        if (!hand.found) {
          root.rotation.x = base.x + Math.sin(now * 0.0012 + phaseNoise) * 0.04;
          root.rotation.y = base.y + Math.cos(now * 0.001 + phaseNoise) * 0.05;
          root.rotation.z = base.z;
        } else {
          root.rotation.copy(base);
        }
      }
    }
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);

setHudVisible(false);
setMessage(t("ui.loadingHands"), "hint");
stageProgressEl.textContent = t("ui.stageProgress", { current: "—", total: "—" });
stageLabelEl.textContent = t("ui.loading");
updateLivesUi();
foundStatusEl.textContent = t("ui.foundDash");
timerEl.textContent = t("ui.timerDash");
setStageStartVisible(false);

Promise.all([loadHandModel(), loadEnvironmentModels()])
  .then(startGame)
  .catch((error: unknown) => {
    console.error(error);
    phase = "gameover";
    setHudVisible(true);
    setMessage(t("ui.loadFailBody"), "wrong");
    showOverlay(t("ui.loadFailTitle"), t("ui.loadFailBody"), t("ui.reload"), false, {
      showRetry: true,
    });
    retryButton.onclick = () => location.reload();
  });
