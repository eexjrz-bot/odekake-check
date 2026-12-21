/** 持ち物1つ分 */
export type Item = {
  id: string;
  name: string;
  checked: boolean;
  /** 持っていく数（設定しないときはなし） */
  count?: number;
  /** 数の単位（枚・個・食分など） */
  unit?: string;
  /** true のときは「1日あたり」の数として、日数をかけ算する */
  perDay?: boolean;
};

/** だれが書いたか（スマホの名前と、端末のしるし） */
export type Author = {
  /** 端末のしるし。「相手が書いたか」はこれでくらべる */
  deviceId: string;
  /** 書いたときのスマホの名前（付けていなければ空文字） */
  name: string;
};

/** 行き先ごとの、家族へのメモ */
export type Memo = {
  text: string;
  by: Author;
  /** 書いた・変えた日時（ISO 形式） */
  updatedAt: string;
};

/** 最後に「準備クリア」した記録 */
export type ClearRecord = {
  by: Author;
  /** クリアした日時（ISO 形式） */
  at: string;
};

/** 行き先1つ分（持ち物リストを持つ） */
export type Place = {
  id: string;
  name: string;
  icon: string;
  items: Item[];
  /** 何日分か（「1日あたり」の持ち物の数にかける）。設定しないときは 1 日 */
  days?: number;
  /** 入れるバッグ（例：青いリュック）。設定しないときはなし */
  bag?: string;
  /** 家族へのメモ。書いていないときはなし */
  memo?: Memo;
  /** 最後にクリアした記録。まだクリアしていないときはなし */
  lastClear?: ClearRecord;
};

/** 買い足すもの1つ分（家族全体で1つの一覧） */
export type ShoppingItem = {
  id: string;
  name: string;
  by: Author;
  /** 足した日時（ISO 形式） */
  addedAt: string;
};

/** 用意しておく行き先（初期データ） */
export type Preset = {
  key: string;
  name: string;
  icon: string;
  items: string[];
};

/** localStorage に保存するデータ全体 */
export type AppData = {
  version: 1;
  /** はじめての行き先選びを終えたか */
  setupDone: boolean;
  places: Place[];
  /** 買い足すもの。今までのデータにはないので、なくても動くようにする */
  shopping?: ShoppingItem[];
};
