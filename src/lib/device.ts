"use client";

// この端末（スマホ）だけの設定。家族のデータとは別に、ブラウザの中（localStorage）だけに保存し、
// サーバーには送らない。
// - id：端末ごとのしるし。「相手が書いたか」を見分けるのに使う（2人とも「ママ」でも見分けられる）
// - name：この端末の名前（ママ・パパなど）。メモなどに「パパからのメモ」と出すのに使う
import { useSyncExternalStore } from "react";
import { newId } from "./places";

const DEVICE_KEY = "odekake-check:device";

/** 名前の長さの上限 */
export const MAX_NAME_LENGTH = 20;
/** 名前を付けていないときに出す名前 */
export const DEFAULT_NAME = "家族";

export type DeviceData = {
  id: string;
  /** 付けていないときは空文字 */
  name: string;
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

/** この端末の名前を変える（前後の空白を取り、長すぎるときは切る） */
export function setDeviceName(name: string) {
  write({ ...getSnapshot(), name: name.trim().slice(0, MAX_NAME_LENGTH) });
  listeners.forEach((l) => l());
}

/** 画面に出す名前（付けていなければ「家族」） */
export function displayName(name: string | undefined): string {
  return name?.trim() || DEFAULT_NAME;
}
