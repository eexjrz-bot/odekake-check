// データを変える処理をまとめたファイル。
// どれも「元のデータは変えずに、新しいデータを返す」作りにしている。
import type { AppData, Author, Item, Place, Preset } from "./types";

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

/** 1回分（1日あたりの物は1日分）の数を「8枚」のような文字にする。数がなければ null */
export function unitAmountText(item: Item): string | null {
  return item.count ? `${item.count}${item.unit ?? ""}` : null;
}

/** 持ち物の数・単位・1日あたりを書きかえる。count を undefined にすると数の設定を消す */
export function setItemAmount(
  data: AppData,
  placeId: string,
  itemId: string,
  amount: Pick<Item, "count" | "unit" | "perDay">,
): AppData {
  return updateItems(data, placeId, (items) =>
    items.map((i) => (i.id === itemId ? { ...i, ...amount } : i)),
  );
}

/** 何日分か選べる範囲 */
export const MIN_DAYS = 1;
export const MAX_DAYS = 30;

/** 何日分か（設定していなければ 1 日） */
export function daysOf(place: Place): number {
  return place.days ?? MIN_DAYS;
}

/** 「1日あたり」の持ち物があるか（あるときだけ「何日？」を出す） */
export function hasPerDayItem(place: Place): boolean {
  return place.items.some((i) => i.count && i.perDay);
}

export function setDays(data: AppData, placeId: string, days: number): AppData {
  const clamped = Math.min(MAX_DAYS, Math.max(MIN_DAYS, Math.round(days)));
  return updatePlace(data, placeId, (p) => ({ ...p, days: clamped }));
}

/**
 * 持っていく数の表示。例：{ total: "24枚", detail: "8枚 × 3日" }。
 * 1日あたりでない物は detail なし。数がなければ null
 */
export function amountText(item: Item, days: number): { total: string; detail?: string } | null {
  const unitAmount = unitAmountText(item);
  if (!item.count || !unitAmount) return null;
  if (!item.perDay) return { total: unitAmount };
  return {
    total: `${item.count * days}${item.unit ?? ""}`,
    detail: `${unitAmount} × ${days}日`,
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
      ? base.items.map((i) => ({ ...newItem(i.name), count: i.count, unit: i.unit, perDay: i.perDay }))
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
