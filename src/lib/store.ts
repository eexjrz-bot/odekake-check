"use client";

// ブラウザの中（localStorage）にデータを保存・読み込みするしくみ。
// useSyncExternalStore（React の外にあるデータを画面と同期させるしくみ）を使い、
// どの画面からでも同じデータを読み書きできるようにしている。
import { useSyncExternalStore } from "react";
import { EMPTY_DATA } from "./places";
import type { AppData } from "./types";

const STORAGE_KEY = "odekake-check:v1";

let cache: AppData | null = null;
const listeners = new Set<() => void>();

function load(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppData;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.places)) {
        return parsed;
      }
    }
  } catch {
    // 読めないときは空のデータから始める
  }
  return EMPTY_DATA;
}

function getSnapshot(): AppData {
  if (cache === null) cache = load();
  return cache;
}

/** サーバーで画面を作るときは、まだデータがないので null */
function getServerSnapshot(): AppData | null {
  return null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // 別のタブで変わったときも反映する
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cache = load();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** データを更新して保存する */
export function updateData(fn: (data: AppData) => AppData) {
  cache = fn(getSnapshot());
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // 保存できなくても、画面の上では反映させる
  }
  listeners.forEach((l) => l());
}

/** 保存データを読む。読み込み前（サーバー側）は null */
export function useAppData(): AppData | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
