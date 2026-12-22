// データを変える処理をまとめたファイル。
// どれも「元のデータは変えずに、新しいデータを返す」作りにしている。
import type { AppData, Author, Item, Place, Preset, ShoppingItem } from "./types";

/** ランダムな ID を作る（http でも動くように crypto.randomUUID には頼らない） */
export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function newItem(name: string): Item {
  return { id: newId(), name, checked: false };
}

export const EMPTY_DATA: AppData = { version: 1, setupDone: false, places: [] };

/** 用意された行き先から、行き先を作る */
export function placeFromPreset(preset: Preset): Place {
  return {
    id: newId(),
    name: preset.name,
    icon: preset.icon,
    items: preset.items.map(newItem),
  };
}

/** 行き先を1つだけ書きかえる */
function updatePlace(
  data: AppData,
  placeId: string,
  fn: (place: Place) => Place,
): AppData {
  return {
    ...data,
    places: data.places.map((p) => (p.id === placeId ? fn(p) : p)),
  };
}

/** 持ち物リストだけを書きかえる */
function updateItems(
  data: AppData,
  placeId: string,
  fn: (items: Item[]) => Item[],
): AppData {
  return updatePlace(data, placeId, (p) => ({ ...p, items: fn(p.items) }));
}

// ---- はじめての行き先選び（F-01） ----

export function finishSetup(data: AppData, presets: Preset[]): AppData {
  return {
    ...data,
    setupDone: true,
    places: [...data.places, ...presets.map(placeFromPreset)],
  };
}

// ---- チェック（F-03・F-04） ----

export function toggleItem(data: AppData, placeId: string, itemId: string): AppData {
  return updateItems(data, placeId, (items) =>
    items.map((i) => (i.id === itemId ? { ...i, checked: !i.checked } : i)),
  );
}

export function resetChecks(data: AppData, placeId: string): AppData {
  return updateItems(data, placeId, (items) =>
    items.map((i) => ({ ...i, checked: false })),
  );
}

/** 「準備クリア」したことを、だれが・いつクリアしたかといっしょに残す */
export function setLastClear(
  data: AppData,
  placeId: string,
  by: Author,
  now: string = new Date().toISOString(),
): AppData {
  return updatePlace(data, placeId, (p) => ({ ...p, lastClear: { by, at: now } }));
}

/** 何個中何個そろったか */
export function progress(place: Place): { done: number; total: number } {
  return {
    done: place.items.filter((i) => i.checked).length,
    total: place.items.length,
  };
}

// ---- 持ち物の編集（F-05） ----

export function addItem(data: AppData, placeId: string, name: string): AppData {
  return updateItems(data, placeId, (items) => [...items, newItem(name)]);
}

/** 選んだ持ち物をまとめて削除する */
export function removeItems(data: AppData, placeId: string, itemIds: string[]): AppData {
  const ids = new Set(itemIds);
  return updateItems(data, placeId, (items) => items.filter((i) => !ids.has(i.id)));
}

export function renameItem(
  data: AppData,
  placeId: string,
  itemId: string,
  name: string,
): AppData {
  return updateItems(data, placeId, (items) =>
    items.map((i) => (i.id === itemId ? { ...i, name } : i)),
  );
}

// ---- 数の設定 ----

/** 数の単位の候補 */
export const UNIT_CHOICES = ["枚", "個", "食分", "本"];

/** 1回分（1日あたり・1泊あたりの物は1日分・1泊分）の数を「8枚」のような文字にする。数がなければ null */
export function unitAmountText(item: Item): string | null {
  return item.count ? `${item.count}${item.unit ?? ""}` : null;
}

/** 数のかけ方：かけ算しない・1日あたり（泊数＋1日分）・1泊あたり（泊数分） */
export type AmountPer = "none" | "day" | "night";

export function amountPer(item: Item): AmountPer {
  if (item.perNight) return "night";
  if (item.perDay) return "day";
  return "none";
}

/** 持ち物の数・単位・数のかけ方を書きかえる。count を undefined にすると数の設定を消す */
export function setItemAmount(
  data: AppData,
  placeId: string,
  itemId: string,
  amount: Pick<Item, "count" | "unit"> & { per: AmountPer },
): AppData {
  const { per, ...rest } = amount;
  return updateItems(data, placeId, (items) =>
    items.map((i) =>
      i.id === itemId ? { ...i, ...rest, perDay: per === "day", perNight: per === "night" } : i,
    ),
  );
}

/** 泊数の範囲（0 は日帰り。保存する日数は 1〜30 日） */
export const MIN_NIGHTS = 0;
export const MAX_NIGHTS = 29;

/** 何泊か（設定していなければ日帰り＝0泊） */
export function nightsOf(place: Place): number {
  return Math.max(MIN_NIGHTS, (place.days ?? 1) - 1);
}

/** 「2泊3日」のような表示。0泊は「日帰り」 */
export function tripText(nights: number): string {
  return nights === 0 ? "日帰り" : `${nights}泊${nights + 1}日`;
}

/** 「1日あたり」「1泊あたり」の持ち物があるか（あるときだけ「何泊？」を出す） */
export function hasMultipliedItem(place: Place): boolean {
  return place.items.some((i) => i.count && amountPer(i) !== "none");
}

/** 泊数を変える。保存は日数（泊数＋1）で行う */
export function setNights(data: AppData, placeId: string, nights: number): AppData {
  const clamped = Math.min(MAX_NIGHTS, Math.max(MIN_NIGHTS, Math.round(nights)));
  return updatePlace(data, placeId, (p) => ({ ...p, days: clamped + 1 }));
}

/**
 * 持っていく数の表示。例：{ total: "24枚", detail: "8枚 × 3日" }、{ total: "2枚", detail: "1枚 × 2泊" }。
 * かけ算しない物は detail なし。数がなければ null
 */
export function amountText(item: Item, nights: number): { total: string; detail?: string } | null {
  const unitAmount = unitAmountText(item);
  if (!item.count || !unitAmount) return null;
  const per = amountPer(item);
  if (per === "none") return { total: unitAmount };
  const times = per === "day" ? nights + 1 : nights;
  return {
    total: `${item.count * times}${item.unit ?? ""}`,
    detail: `${unitAmount} × ${times}${per === "day" ? "日" : "泊"}`,
  };
}

// ---- 行き先の追加（F-06） ----

/**
 * 新しい行き先を作る。baseId を渡すと、その行き先の持ち物を引き継ぐ（チェックは外した状態）。
 * 作った行き先の id もいっしょに返す。
 */
export function createPlace(
  data: AppData,
  input: { name: string; icon: string; baseId?: string },
): { data: AppData; id: string } {
  const base = data.places.find((p) => p.id === input.baseId);
  const place: Place = {
    id: newId(),
    name: input.name,
    icon: input.icon,
    // バッグも引き継ぐ（メモ・クリアの記録は、その行き先だけのものなので引き継がない）
    ...(base?.bag && { bag: base.bag }),
    items: base
      ? base.items.map((i) => ({
          ...newItem(i.name),
          count: i.count,
          unit: i.unit,
          perDay: i.perDay,
          perNight: i.perNight,
        }))
      : [],
  };
  return { data: { ...data, places: [...data.places, place] }, id: place.id };
}

// ---- 行き先の編集・削除（F-07） ----

export function renamePlace(data: AppData, placeId: string, name: string): AppData {
  return updatePlace(data, placeId, (p) => ({ ...p, name }));
}

/** バッグの名前の長さの上限 */
export const MAX_BAG_LENGTH = 30;

/** 入れるバッグを書きかえる。空にするとバッグの設定をなくす */
export function setBag(data: AppData, placeId: string, bag: string): AppData {
  const trimmed = bag.trim().slice(0, MAX_BAG_LENGTH);
  return updatePlace(data, placeId, (p) => {
    const next: Place = { ...p, bag: trimmed };
    if (!trimmed) delete next.bag;
    return next;
  });
}

/** メモの長さの上限 */
export const MAX_MEMO_LENGTH = 500;

/**
 * メモを書きかえる。だれが・いつ書いたかもいっしょに残す。空にするとメモを消す。
 * 中身が変わっていないときは何もしない（相手のスマホで「新しいメモ」にならないように）
 */
export function setMemo(
  data: AppData,
  placeId: string,
  text: string,
  by: Author,
  now: string = new Date().toISOString(),
): AppData {
  const trimmed = text.trim().slice(0, MAX_MEMO_LENGTH);
  return updatePlace(data, placeId, (p) => {
    if (trimmed === (p.memo?.text ?? "")) return p;
    const next: Place = { ...p, memo: { text: trimmed, by, updatedAt: now } };
    if (!trimmed) delete next.memo;
    return next;
  });
}

export function deletePlace(data: AppData, placeId: string): AppData {
  return { ...data, places: data.places.filter((p) => p.id !== placeId) };
}

/** 用意された行き先をあとから追加する。作った行き先の id もいっしょに返す */
export function addPresetPlace(data: AppData, preset: Preset): { data: AppData; id: string } {
  const place = placeFromPreset(preset);
  return { data: { ...data, places: [...data.places, place] }, id: place.id };
}

/** まだ追加していない（同じ名前の行き先がない）用意された行き先 */
export function remainingPresets(data: AppData, presets: Preset[]): Preset[] {
  const names = new Set(data.places.map((p) => p.name));
  return presets.filter((p) => !names.has(p.name));
}

/** ドラッグで、持ち物 fromId を toId のあった位置へ動かす */
export function reorderItem(
  data: AppData,
  placeId: string,
  fromId: string,
  toId: string,
): AppData {
  return updateItems(data, placeId, (items) => {
    const from = items.findIndex((i) => i.id === fromId);
    const to = items.findIndex((i) => i.id === toId);
    if (from < 0 || to < 0 || from === to) return items;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    return next;
  });
}

// ---- 買い足すもの（家族全体で1つの一覧） ----

/** 買い足すものの名前の長さの上限（持ち物の名前と同じ） */
export const MAX_SHOPPING_NAME_LENGTH = 100;
/** 買い足すものの数の上限（サーバーの上限と合わせる） */
export const MAX_SHOPPING = 200;

/** くらべるときの名前（前後の空白を取り、大文字・小文字をそろえる） */
const shoppingKey = (name: string) => name.trim().toLowerCase();

/** 同じ名前が、もう買い足すものに入っているか */
export function hasShopping(list: ShoppingItem[] | undefined, name: string): boolean {
  const key = shoppingKey(name);
  return (list ?? []).some((s) => shoppingKey(s.name) === key);
}

/**
 * 買い足すものに足す。空の名前・同じ名前がすでにあるとき・いっぱいのときは何もしない。
 * だれが・いつ足したかもいっしょに残す
 */
export function addShopping(
  data: AppData,
  name: string,
  by: Author,
  now: string = new Date().toISOString(),
): AppData {
  const trimmed = name.trim().slice(0, MAX_SHOPPING_NAME_LENGTH);
  const list = data.shopping ?? [];
  if (!trimmed || hasShopping(list, trimmed) || list.length >= MAX_SHOPPING) return data;
  return { ...data, shopping: [...list, { id: newId(), name: trimmed, by, addedAt: now }] };
}

/** 買い足すものから消す（「買った」） */
export function removeShopping(data: AppData, id: string): AppData {
  return { ...data, shopping: (data.shopping ?? []).filter((s) => s.id !== id) };
}

/** 消した買い足すものを、もとに戻す（「元に戻す」）。同じ名前が入りなおしていたら何もしない */
export function restoreShopping(data: AppData, item: ShoppingItem): AppData {
  const list = data.shopping ?? [];
  if (hasShopping(list, item.name) || list.length >= MAX_SHOPPING) return data;
  // 足した日時はそのままなので、もとの位置に戻るように並べなおす
  return {
    ...data,
    shopping: [...list, item].sort((a, b) => a.addedAt.localeCompare(b.addedAt) || a.id.localeCompare(b.id)),
  };
}
