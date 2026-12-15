import type { Preset } from "./types";

/** 共通の基本の持ち物 */
const BASIC = [
  "おむつ",
  "おしりふき",
  "着替え",
  "タオル",
  "ハンカチ・ティッシュ",
  "母子手帳",
  "保険証・医療証",
  "飲み物",
  "おやつ",
  "ビニール袋",
];

/** 用意しておく行き先と持ち物（requirements.md の初期データ） */
export const PRESETS: Preset[] = [
  {
    key: "park",
    name: "公園",
    icon: "🛝",
    items: [...BASIC, "帽子", "日焼け止め", "砂場セット", "ウェットティッシュ"],
  },
  {
    key: "hospital",
    name: "病院",
    icon: "🏥",
    items: [...BASIC, "診察券", "お薬手帳", "おもちゃ・絵本"],
  },
  {
    key: "family",
    name: "実家",
    icon: "🏠",
    items: [...BASIC, "おみやげ"],
  },
  {
    key: "shopping",
    name: "買い物",
    icon: "🛒",
    items: [...BASIC, "エコバッグ"],
  },
  {
    key: "overnight",
    name: "お泊まり",
    icon: "🧳",
    // 「着替え」は「着替え（日数分）」に置きかえて、重ならないようにする
    items: [
      ...BASIC.map((name) => (name === "着替え" ? "着替え（日数分）" : name)),
      "パジャマ",
      "歯ブラシ",
      "お風呂セット",
      "いつものぬいぐるみ",
    ],
  },
  {
    key: "nursery",
    name: "保育園／幼稚園",
    icon: "🎒",
    items: ["着替え", "連絡帳", "タオル", "コップ", "お昼寝セット", "名前シール"],
  },
  {
    key: "lesson",
    name: "習いごと",
    icon: "🎵",
    items: ["タオル", "飲み物", "着替え"],
  },
];

/** 自分で作る行き先に使えるアイコン */
export const ICON_CHOICES = [
  "📍", "🛝", "🏥", "🏠", "🛒", "🧳", "🎒", "🎵",
  "🚗", "🚃", "🏖️", "🎡", "🍽️", "⛪", "💇", "🐘",
];
