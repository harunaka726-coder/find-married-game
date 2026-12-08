export type LangCode = "en" | "es" | "zh" | "ja";
export type LangSetting = "auto" | LangCode;

export type Dict = Record<string, string>;

const JA: Dict = {
  "meta.title": "既婚者を探せ！",
  "nav.howto": "遊び方",
  "nav.lang": "言語",
  "nav.lang.auto": "自動",
  "nav.lang.en": "English",
  "nav.lang.es": "Español",
  "nav.lang.zh": "中文",
  "nav.lang.ja": "日本語",
  "mute.on": "消音",
  "mute.off": "消音解除",
  "footer.privacy": "Privacy Policy",
  "footer.contact": "お問い合わせ",
  "footer.works": "他の作品",
  "footer.copyright": "© 2026 Haru Nakajima",
  "opening.title": "既婚者を探せ！",
  "opening.lead": "左手の薬指にある金の指輪を見つけ、紛れ込んだ既婚者を炙り出そう。",
  "opening.how1": "指輪のある指をタップ／クリックして指摘します。",
  "opening.how2": "間違えるとライフが減ります。ゼロでゲームオーバー。",
  "opening.how3": "制限時間内にステージの既婚者を全員見つけましょう。",
  "opening.start": "はじめる",
  "ending.title": "クリア！",
  "ending.message":
    "みごとに全ての既婚者を炙り出しました。おめでとうございます。よかったですね。",
  "ending.again": "もう一度遊ぶ",
  "ending.opening": "タイトルへ",
  "ui.stageProgress": "ステージ {current} / {total}",
  "ui.loading": "読み込み中",
  "ui.loadingHands": "手のモデルを読み込み中…",
  "ui.loadFailTitle": "読み込み失敗",
  "ui.loadFailBody": "モデルの読み込みに失敗しました。ページを再読み込みしてください。",
  "ui.reload": "再読み込み",
  "ui.lives": "ライフ",
  "ui.timerNone": "制限なし",
  "ui.timerRemain": "残り {sec} 秒",
  "ui.timerDash": "残り — 秒",
  "ui.found": "発見：{found}／{total}",
  "ui.foundDash": "発見：—／—",
  "ui.marriedHint": "既婚者：{count}人",
  "ui.start": "スタート",
  "ui.retire": "リタイア",
  "ui.retry": "最初から",
  "ui.playAgain": "最初から遊ぶ",
  "ui.correctRemain": "正解！既婚者発見！ 残り {remain} 人",
  "ui.stageClearShort": "ステージクリア",
  "ui.stageClearMsg": "{name} クリア！（{time}）",
  "ui.allClearMsg": "全ステージクリア",
  "ui.alreadyFound": "この人はもう見つけ済みです",
  "ui.gameOver": "ゲームオーバー",
  "ui.timeUp": "時間切れ",
  "ui.retired": "リタイア",
  "ui.clear": "クリア",
  "ui.clearTitle": "クリア",
  "ui.clearTimes": "クリアタイム",
  "status.clear": "クリア",
  "status.retire": "リタイア",
  "status.time": "時間切れ",
  "status.lives": "ゲームオーバー",
  "stages.tutorial.name": "チュートリアル",
  "stages.train1.name": "電車内 1",
  "stages.train2.name": "電車内 2",
  "stages.train3.name": "電車内 3",
  "stages.izakaya1.name": "居酒屋 1",
  "stages.izakaya2.name": "居酒屋 2",
  "stages.izakaya3.name": "居酒屋 3",
  "speech.ambient.generic1": "この中に既婚者の方はおられませんか…",
  "speech.ambient.generic2": "既婚者が、この中に紛れ込んでいる…",
  "speech.ambient.train": "お客様の中に既婚者の方はおられませんか…",
  "speech.accuse.1": "あなた既婚者ね！！",
  "speech.accuse.2": "私の目はごまかせないわよ",
  "speech.accuse.3": "だまされないわ",
  "speech.accuse.4": "期待させやがって",
  "speech.accuse.5": "あんた既婚者ね…",
  "speech.accuse.6": "独身だと信じてたのに…",
  "speech.accuse.7": "ねぇ、既婚者なの？ねぇ？ねぇ！？",
  "speech.accuse.8": "もしや既婚者？",
  "speech.accuse.9": "既婚者にちがいない",
  "speech.accuse.10": "…みーつけた",
  "speech.accuse.11": "キコンシャァ ァ ァ ァ ア！！",
  "speech.wrong.1": "え、違いますけど…",
  "speech.wrong.2": "独身です",
  "speech.correct.1": "はい、幸せです",
  "speech.correct.2": "確かに結婚してますが、それが何か？",
  "speech.correct.3": "どうして既婚者を目の敵にするんですか？",
  "speech.correct.4": "一緒に飲みませんか",
  "howto.pageTitle": "遊び方 — 既婚者を探せ！",
  "howto.heading": "遊び方",
  "howto.back": "ゲームへ戻る",
  "howto.p1": "画面に並ぶ手の中から、左手の薬指に金の指輪をしている人を見つけます。",
  "howto.p2": "指輪をタップ／クリックして指摘。正解で発見数が増え、全員見つけるとステージクリアです。",
  "howto.p3": "別の指や右手の指輪はダミーです。間違えるとライフが減り、ゼロでゲームオーバー。",
  "howto.p4": "電車内・居酒屋では視点移動（＜＞∧∨）で周りを探せます。制限時間に注意。",
  "howto.p5": "右上の地球儀から言語を切り替えできます。",
};

const EN: Dict = {
  "meta.title": "Find the Married!",
  "nav.howto": "How to Play",
  "nav.lang": "Language",
  "nav.lang.auto": "Auto",
  "nav.lang.en": "English",
  "nav.lang.es": "Español",
  "nav.lang.zh": "中文",
  "nav.lang.ja": "日本語",
  "mute.on": "Mute",
  "mute.off": "Unmute",
  "footer.privacy": "Privacy Policy",
  "footer.contact": "Contact",
  "footer.works": "Other Works",
  "footer.copyright": "© 2026 Haru Nakajima",
  "opening.title": "Find the Married!",
  "opening.lead": "Spot the gold ring on the left ring finger and flush out the married people hiding in the crowd.",
  "opening.how1": "Tap or click the finger with the ring to accuse them.",
  "opening.how2": "Mistakes cost a life. Hit zero and it’s game over.",
  "opening.how3": "Find every married person in the stage before time runs out.",
  "opening.start": "Play",
  "ending.title": "Cleared!",
  "ending.message":
    "You brilliantly exposed every married person. Congratulations. Well done.",
  "ending.again": "Play again",
  "ending.opening": "Title",
  "ui.stageProgress": "Stage {current} / {total}",
  "ui.loading": "Loading",
  "ui.loadingHands": "Loading hand models…",
  "ui.loadFailTitle": "Load failed",
  "ui.loadFailBody": "Failed to load models. Please reload the page.",
  "ui.reload": "Reload",
  "ui.lives": "Lives",
  "ui.timerNone": "No limit",
  "ui.timerRemain": "{sec}s left",
  "ui.timerDash": "— s left",
  "ui.found": "Found: {found}/{total}",
  "ui.foundDash": "Found: —/—",
  "ui.marriedHint": "Married: {count}",
  "ui.start": "Start",
  "ui.retire": "Retire",
  "ui.retry": "From start",
  "ui.playAgain": "Play from start",
  "ui.correctRemain": "Correct! Married found. {remain} left",
  "ui.stageClearShort": "Stage clear",
  "ui.stageClearMsg": "{name} cleared! ({time})",
  "ui.allClearMsg": "All stages cleared",
  "ui.alreadyFound": "You already found this person",
  "ui.gameOver": "Game Over",
  "ui.timeUp": "Time’s up",
  "ui.retired": "Retired",
  "ui.clear": "Clear",
  "ui.clearTitle": "Clear",
  "ui.clearTimes": "Clear times",
  "status.clear": "Clear",
  "status.retire": "Retired",
  "status.time": "Time’s up",
  "status.lives": "Game Over",
  "stages.tutorial.name": "Tutorial",
  "stages.train1.name": "Train 1",
  "stages.train2.name": "Train 2",
  "stages.train3.name": "Train 3",
  "stages.izakaya1.name": "Izakaya 1",
  "stages.izakaya2.name": "Izakaya 2",
  "stages.izakaya3.name": "Izakaya 3",
  "speech.ambient.generic1": "Is there a married person among you…?",
  "speech.ambient.generic2": "A married person is hiding in this crowd…",
  "speech.ambient.train": "Is there a married passenger among you…?",
  "speech.accuse.1": "You’re married!!",
  "speech.accuse.2": "My eyes don’t lie",
  "speech.accuse.3": "I won’t be fooled",
  "speech.accuse.4": "You got my hopes up",
  "speech.accuse.5": "You’re married…",
  "speech.accuse.6": "I thought you were single…",
  "speech.accuse.7": "Hey, are you married? Hey? Hey!?",
  "speech.accuse.8": "Could you be married?",
  "speech.accuse.9": "You must be married",
  "speech.accuse.10": "…Gotcha",
  "speech.accuse.11": "MAAARRRIEEEDDD!!",
  "speech.wrong.1": "Uh, no…?",
  "speech.wrong.2": "I’m single",
  "speech.correct.1": "Yes, and happily so",
  "speech.correct.2": "I am married—so what?",
  "speech.correct.3": "Why target married people?",
  "speech.correct.4": "Want to grab a drink?",
  "howto.pageTitle": "How to Play — Find the Married!",
  "howto.heading": "How to Play",
  "howto.back": "Back to game",
  "howto.p1": "Among the hands on screen, find people with a gold ring on the left ring finger.",
  "howto.p2": "Tap or click the ring to accuse. Correct finds raise your count; clear the stage by finding everyone.",
  "howto.p3": "Rings on other fingers or the right hand are decoys. Mistakes cost lives; zero means game over.",
  "howto.p4": "On train and izakaya stages, use ＜＞∧∨ to look around. Watch the timer.",
  "howto.p5": "Use the globe menu (top right) to change language.",
};

const ES: Dict = {
  "meta.title": "¡Busca a los casados!",
  "nav.howto": "Cómo jugar",
  "nav.lang": "Idioma",
  "nav.lang.auto": "Auto",
  "nav.lang.en": "English",
  "nav.lang.es": "Español",
  "nav.lang.zh": "中文",
  "nav.lang.ja": "日本語",
  "mute.on": "Silenciar",
  "mute.off": "Activar sonido",
  "footer.privacy": "Privacy Policy",
  "footer.contact": "Contacto",
  "footer.works": "Otros trabajos",
  "footer.copyright": "© 2026 Haru Nakajima",
  "opening.title": "¡Busca a los casados!",
  "opening.lead": "Encuentra el anillo de oro en el dedo anular izquierdo y desenmascara a los casados.",
  "opening.how1": "Toca o haz clic en el dedo con el anillo para acusar.",
  "opening.how2": "Los errores quitan una vida. Si llegas a cero, game over.",
  "opening.how3": "Encuentra a todos los casados del escenario antes de que acabe el tiempo.",
  "opening.start": "Jugar",
  "ending.title": "¡Completado!",
  "ending.message":
    "Has expuesto con maestría a todos los casados. Felicidades. Qué bien.",
  "ending.again": "Jugar de nuevo",
  "ending.opening": "Título",
  "ui.stageProgress": "Escenario {current} / {total}",
  "ui.loading": "Cargando",
  "ui.loadingHands": "Cargando modelos de manos…",
  "ui.loadFailTitle": "Error de carga",
  "ui.loadFailBody": "No se pudieron cargar los modelos. Recarga la página.",
  "ui.reload": "Recargar",
  "ui.lives": "Vidas",
  "ui.timerNone": "Sin límite",
  "ui.timerRemain": "{sec}s restantes",
  "ui.timerDash": "— s restantes",
  "ui.found": "Hallados: {found}/{total}",
  "ui.foundDash": "Hallados: —/—",
  "ui.marriedHint": "Casados: {count}",
  "ui.start": "Empezar",
  "ui.retire": "Retirarse",
  "ui.retry": "Desde el inicio",
  "ui.playAgain": "Jugar desde el inicio",
  "ui.correctRemain": "¡Correcto! Casado hallado. Quedan {remain}",
  "ui.stageClearShort": "Escenario completado",
  "ui.stageClearMsg": "¡{name} completado! ({time})",
  "ui.allClearMsg": "Todos los escenarios completados",
  "ui.alreadyFound": "Ya encontraste a esta persona",
  "ui.gameOver": "Game Over",
  "ui.timeUp": "Se acabó el tiempo",
  "ui.retired": "Retirado",
  "ui.clear": "Completado",
  "ui.clearTitle": "Completado",
  "ui.clearTimes": "Tiempos",
  "status.clear": "Completado",
  "status.retire": "Retirado",
  "status.time": "Tiempo",
  "status.lives": "Game Over",
  "stages.tutorial.name": "Tutorial",
  "stages.train1.name": "Tren 1",
  "stages.train2.name": "Tren 2",
  "stages.train3.name": "Tren 3",
  "stages.izakaya1.name": "Izakaya 1",
  "stages.izakaya2.name": "Izakaya 2",
  "stages.izakaya3.name": "Izakaya 3",
  "speech.ambient.generic1": "¿Hay alguna persona casada entre ustedes…?",
  "speech.ambient.generic2": "Hay una persona casada escondida aquí…",
  "speech.ambient.train": "¿Hay algún pasajero casado entre ustedes…?",
  "speech.accuse.1": "¡Estás casado/a!",
  "speech.accuse.2": "Mis ojos no mienten",
  "speech.accuse.3": "No me engañas",
  "speech.accuse.4": "Me hiciste ilusionarme",
  "speech.accuse.5": "Estás casado/a…",
  "speech.accuse.6": "Pensé que eras soltero/a…",
  "speech.accuse.7": "Oye, ¿estás casado/a? ¿Eh? ¿Eh!?",
  "speech.accuse.8": "¿Será que estás casado/a?",
  "speech.accuse.9": "Seguro que estás casado/a",
  "speech.accuse.10": "…Te encontré",
  "speech.accuse.11": "¡¡CAASAAADOOO!!",
  "speech.wrong.1": "Eh, no…",
  "speech.wrong.2": "Soy soltero/a",
  "speech.correct.1": "Sí, y feliz",
  "speech.correct.2": "Estoy casado/a, ¿y qué?",
  "speech.correct.3": "¿Por qué atacas a los casados?",
  "speech.correct.4": "¿Tomamos algo?",
  "howto.pageTitle": "Cómo jugar — ¡Busca a los casados!",
  "howto.heading": "Cómo jugar",
  "howto.back": "Volver al juego",
  "howto.p1": "Entre las manos en pantalla, busca a quienes llevan un anillo de oro en el anular izquierdo.",
  "howto.p2": "Toca o haz clic en el anillo para acusar. Los aciertos suman; completa el escenario al encontrar a todos.",
  "howto.p3": "Anillos en otros dedos o en la mano derecha son señuelos. Los errores quitan vidas.",
  "howto.p4": "En tren e izakaya usa ＜＞∧∨ para mirar alrededor. Vigila el tiempo.",
  "howto.p5": "Cambia el idioma con el menú del globo (arriba a la derecha).",
};

const ZH: Dict = {
  "meta.title": "找出已婚者！",
  "nav.howto": "玩法",
  "nav.lang": "语言",
  "nav.lang.auto": "自动",
  "nav.lang.en": "English",
  "nav.lang.es": "Español",
  "nav.lang.zh": "中文",
  "nav.lang.ja": "日本語",
  "mute.on": "静音",
  "mute.off": "取消静音",
  "footer.privacy": "Privacy Policy",
  "footer.contact": "联系我们",
  "footer.works": "其他作品",
  "footer.copyright": "© 2026 Haru Nakajima",
  "opening.title": "找出已婚者！",
  "opening.lead": "找出左手无名指上的金戒指，揪出混在人群中的已婚者。",
  "opening.how1": "点击戴着戒指的手指进行指认。",
  "opening.how2": "指错会扣生命。生命归零则游戏结束。",
  "opening.how3": "在时限内找出关卡中的全部已婚者。",
  "opening.start": "开始",
  "ending.title": "通关！",
  "ending.message": "你出色地揪出了所有已婚者。恭喜你。真棒。",
  "ending.again": "再玩一次",
  "ending.opening": "返回标题",
  "ui.stageProgress": "关卡 {current} / {total}",
  "ui.loading": "加载中",
  "ui.loadingHands": "正在加载手部模型…",
  "ui.loadFailTitle": "加载失败",
  "ui.loadFailBody": "模型加载失败。请刷新页面。",
  "ui.reload": "刷新",
  "ui.lives": "生命",
  "ui.timerNone": "无限制",
  "ui.timerRemain": "剩余 {sec} 秒",
  "ui.timerDash": "剩余 — 秒",
  "ui.found": "发现：{found}/{total}",
  "ui.foundDash": "发现：—/—",
  "ui.marriedHint": "已婚者：{count}人",
  "ui.start": "开始",
  "ui.retire": "退出",
  "ui.retry": "从头开始",
  "ui.playAgain": "从头开始玩",
  "ui.correctRemain": "正确！发现已婚者。还剩 {remain} 人",
  "ui.stageClearShort": "关卡通过",
  "ui.stageClearMsg": "{name} 通过！（{time}）",
  "ui.allClearMsg": "全部关卡通过",
  "ui.alreadyFound": "这个人已经找到了",
  "ui.gameOver": "游戏结束",
  "ui.timeUp": "时间到",
  "ui.retired": "退出",
  "ui.clear": "通过",
  "ui.clearTitle": "通过",
  "ui.clearTimes": "通关时间",
  "status.clear": "通过",
  "status.retire": "退出",
  "status.time": "时间到",
  "status.lives": "游戏结束",
  "stages.tutorial.name": "教程",
  "stages.train1.name": "电车 1",
  "stages.train2.name": "电车 2",
  "stages.train3.name": "电车 3",
  "stages.izakaya1.name": "居酒屋 1",
  "stages.izakaya2.name": "居酒屋 2",
  "stages.izakaya3.name": "居酒屋 3",
  "speech.ambient.generic1": "请问这里有已婚者吗…",
  "speech.ambient.generic2": "已婚者混在这群人里…",
  "speech.ambient.train": "请问乘客中有已婚者吗…",
  "speech.accuse.1": "你已婚了！！",
  "speech.accuse.2": "我的眼睛骗不了人",
  "speech.accuse.3": "别想骗我",
  "speech.accuse.4": "还让我期待了一下",
  "speech.accuse.5": "你已婚了…",
  "speech.accuse.6": "我还以为你单身…",
  "speech.accuse.7": "喂，你已婚了吗？喂？喂！？",
  "speech.accuse.8": "难道你已婚了？",
  "speech.accuse.9": "你一定已婚了",
  "speech.accuse.10": "…找到你了",
  "speech.accuse.11": "已婚者啊啊啊！！",
  "speech.wrong.1": "呃，不对吧…",
  "speech.wrong.2": "我是单身",
  "speech.correct.1": "是的，而且很幸福",
  "speech.correct.2": "我确实结婚了，那又怎样？",
  "speech.correct.3": "为什么要针对已婚者？",
  "speech.correct.4": "一起喝一杯？",
  "howto.pageTitle": "玩法 — 找出已婚者！",
  "howto.heading": "玩法",
  "howto.back": "返回游戏",
  "howto.p1": "在画面中的手里，找出左手无名指戴金戒指的人。",
  "howto.p2": "点击戒指进行指认。正确会增加发现数，找齐即可通关。",
  "howto.p3": "其他手指或右手的戒指是诱饵。指错会扣生命，归零则结束。",
  "howto.p4": "电车与居酒屋关卡可用 ＜＞∧∨ 环顾四周。注意限时。",
  "howto.p5": "右上角地球仪可切换语言。",
};

const TABLES: Record<LangCode, Dict> = { ja: JA, en: EN, es: ES, zh: ZH };
const STORAGE_KEY = "find-married-lang";

let setting: LangSetting = "auto";
let resolved: LangCode = "ja";
const listeners = new Set<() => void>();

function detectLang(): LangCode {
  const raw = (navigator.language || "en").toLowerCase();
  if (raw.startsWith("ja")) return "ja";
  if (raw.startsWith("es")) return "es";
  if (raw.startsWith("zh")) return "zh";
  return "en";
}

function resolve(next: LangSetting): LangCode {
  return next === "auto" ? detectLang() : next;
}

export function getLangSetting(): LangSetting {
  return setting;
}

export function getLang(): LangCode {
  return resolved;
}

export function setLangSetting(next: LangSetting): void {
  setting = next;
  resolved = resolve(next);
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* ignore */
  }
  document.documentElement.lang = resolved === "zh" ? "zh-Hans" : resolved;
  document.title = t("meta.title");
  for (const fn of listeners) fn();
}

export function initI18n(): void {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    stored = null;
  }
  const next: LangSetting =
    stored === "auto" || stored === "en" || stored === "es" || stored === "zh" || stored === "ja"
      ? stored
      : "auto";
  setLangSetting(next);
}

export function onLangChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key: string, vars?: Record<string, string | number>): string {
  const table = TABLES[resolved] ?? EN;
  let text = table[key] ?? EN[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

export function marriedHint(count: number): string {
  return t("ui.marriedHint", { count });
}
