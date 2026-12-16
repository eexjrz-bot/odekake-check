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

/** 行き先1つ分（持ち物リストを持つ） */
export type Place = {
  id: string;
  name: string;
  icon: string;
  items: Item[];
  /** 何日分か（「1日あたり」の持ち物の数にかける）。設定しないときは 1 日 */
  days?: number;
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
};
