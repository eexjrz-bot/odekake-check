/** 持ち物1つ分 */
export type Item = {
  id: string;
  name: string;
  checked: boolean;
};

/** 行き先1つ分（持ち物リストを持つ） */
export type Place = {
  id: string;
  name: string;
  icon: string;
  items: Item[];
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
