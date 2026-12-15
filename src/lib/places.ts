// データを変える処理をまとめたファイル。
// どれも「元のデータは変えずに、新しいデータを返す」作りにしている。
import type { AppData, Item, Place, Preset } from "./types";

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

/** 持ち物を上（-1）か下（+1）へ1つ動かす */
export function moveItem(
  data: AppData,
  placeId: string,
  itemId: string,
  delta: -1 | 1,
): AppData {
  return updateItems(data, placeId, (items) => {
    const from = items.findIndex((i) => i.id === itemId);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= items.length) return items;
    const next = [...items];
    [next[from], next[to]] = [next[to], next[from]];
    return next;
  });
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
    items: base ? base.items.map((i) => newItem(i.name)) : [],
  };
  return { data: { ...data, places: [...data.places, place] }, id: place.id };
}

// ---- 行き先の編集・削除（F-07） ----

export function renamePlace(data: AppData, placeId: string, name: string): AppData {
  return updatePlace(data, placeId, (p) => ({ ...p, name }));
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
