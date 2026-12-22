"use client";

// この端末（スマホ）だけの設定。家族のデータとは別に、ブラウザの中（localStorage）だけに保存し、
// サーバーには送らない。
// - id：端末ごとのしるし。「相手が書いたか」を見分けるのに使う（2人とも「ママ」でも見分けられる）
// - name：この端末の名前（ママ・パパなど）。メモなどに「パパからのメモ」と出すのに使う
// - seenMemos：どの行き先の、どのメモを読んだか（「わかった」を押したか）
// - seenClears：家族の「準備クリア」のお知らせを、どれまで見たか（「わかった」を押したか）
// - seenShopping：家族が足した買い足すもののうち、見たもの
import { useSyncExternalStore } from "react";
import { newId } from "./places";
import type { Author, ClearRecord, Memo, ShoppingItem } from "./types";

const DEVICE_KEY = "odekake-check:device";

/** 名前の長さの上限 */
export const MAX_NAME_LENGTH = 20;
/** 名前を付けていないときに出す名前 */
export const DEFAULT_NAME = "家族";

export type DeviceData = {
  id: string;
  /** 付けていないときは空文字 */
  name: string;
  /** 読んだメモ。行き先の id → 読んだメモの updatedAt */
  seenMemos?: Record<string, string>;
  /** 見たクリアのお知らせ。行き先の id → 見たクリアの日時 */
  seenClears?: Record<string, string>;
  /** 見た買い足すもの（家族が足したもの）の id */
  seenShopping?: string[];
};

let device: DeviceData | null = null;
const listeners = new Set<() => void>();

function read(): DeviceData | null {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(DEVICE_KEY) ?? "null") as DeviceData | null;
    if (parsed && typeof parsed.id === "string" && parsed.id && typeof parsed.name === "string") {
      return parsed;
    }
  } catch {
    // 読めないときは作り直す
  }
  return null;
}

function write(next: DeviceData) {
  device = next;
  try {
    window.localStorage.setItem(DEVICE_KEY, JSON.stringify(next));
  } catch {
    // 保存できなくても、画面の上では反映させる
  }
}

function getSnapshot(): DeviceData {
  if (!device) {
    // はじめてのときは、しるしを作って保存する（画面を描いている途中なので、ほかへは知らせない）
    device = read() ?? { id: newId(), name: "" };
    write(device);
  }
  return device;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // 別のタブで名前を変えたときも反映する
  const onStorage = (e: StorageEvent) => {
    if (e.key !== DEVICE_KEY) return;
    device = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** この端末の設定を読む。サーバーで画面を作るときは null */
export function useDevice(): DeviceData | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

function update(fn: (d: DeviceData) => DeviceData) {
  write(fn(getSnapshot()));
  listeners.forEach((l) => l());
}

/** この端末の名前を変える（前後の空白を取り、長すぎるときは切る） */
export function setDeviceName(name: string) {
  update((d) => ({ ...d, name: name.trim().slice(0, MAX_NAME_LENGTH) }));
}

/** 今のこの端末を「書いた人」として返す（メモなどに付ける） */
export function currentAuthor(): Author {
  const d = getSnapshot();
  return { deviceId: d.id, name: d.name };
}

/** メモを読んだことにする（「わかった」） */
export function markMemoSeen(placeId: string, memo: Memo) {
  update((d) => ({ ...d, seenMemos: { ...d.seenMemos, [placeId]: memo.updatedAt } }));
}

/**
 * 目立たせる「新しいメモ」か。相手のスマホが書いた・変えたメモで、まだ「わかった」を押していないとき。
 * 家族で使っていないときは、自分用のメモなので目立たせない
 */
export function isNewMemo(
  placeId: string,
  memo: Memo | undefined,
  device: DeviceData | null,
  inFamily: boolean,
): boolean {
  if (!memo || !device || !inFamily) return false;
  if (memo.by.deviceId === device.id) return false;
  return device.seenMemos?.[placeId] !== memo.updatedAt;
}

/** クリアのお知らせを見たことにする（「わかった」） */
export function markClearSeen(placeId: string, clear: ClearRecord) {
  update((d) => ({ ...d, seenClears: { ...d.seenClears, [placeId]: clear.at } }));
}

/** 出すべき「家族がクリアしました」のお知らせか。相手のスマホのクリアで、まだ「わかった」を押していないとき */
export function isNewClear(
  placeId: string,
  clear: ClearRecord | undefined,
  device: DeviceData | null,
  inFamily: boolean,
): boolean {
  if (!clear || !device || !inFamily) return false;
  if (clear.by.deviceId === device.id) return false;
  return device.seenClears?.[placeId] !== clear.at;
}

/**
 * この画面を開いているあいだ「NEW」を出しつづける買い足すもの。
 * 見たことはすぐスマホに覚えるが、見ているあいだに NEW が消えると気づけないので、ここで覚えておく
 * （ページを開きなおすと消える）
 */
const showingNewShopping = new Set<string>();

/**
 * 「NEW」を出す買い足すものの id。相手のスマホが足したもので、まだ見ていないもの。
 * 家族で使っていないときは、自分用の一覧なので出さない
 */
export function newShoppingIds(
  items: ShoppingItem[],
  device: DeviceData | null,
  inFamily: boolean,
): string[] {
  if (!device || !inFamily) return [];
  const seen = new Set(device.seenShopping);
  return items
    .filter((s) => showingNewShopping.has(s.id) || (s.by.deviceId !== device.id && !seen.has(s.id)))
    .map((s) => s.id);
}

/**
 * 買い足すものを見たことにする。今の一覧にないもの（買ったもの）は、覚えておく必要がないので忘れる。
 * まだ見ていなかったものは、この画面を開いているあいだは「NEW」を出しつづける
 */
export function markShoppingSeen(items: ShoppingItem[], newIds: string[]) {
  const d = getSnapshot();
  const seen = new Set(d.seenShopping);
  const unseen = newIds.filter((id) => !seen.has(id) && !showingNewShopping.has(id));
  if (unseen.length === 0) return;
  unseen.forEach((id) => showingNewShopping.add(id));
  const ids = new Set(items.map((s) => s.id));
  const next = [...seen, ...unseen].filter((id) => ids.has(id));
  update((x) => ({ ...x, seenShopping: next }));
}

/** 画面に出す名前（付けていなければ「家族」） */
export function displayName(name: string | undefined): string {
  return name?.trim() || DEFAULT_NAME;
}
