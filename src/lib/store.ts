"use client";

// データを保存・読み込みするしくみ。保存先は2通り：
// - 家族コードがない人：ブラウザの中（localStorage）だけ。サーバーには何も送らない
// - 家族コードがある人：サーバー（Supabase）。画面はすぐ変え、うしろで変わったところだけを送る
// useSyncExternalStore（React の外にあるデータを画面と同期させるしくみ）を使い、
// どの画面からでも同じデータを読み書きできるようにしている。
import { useSyncExternalStore } from "react";
import { createFamily, fetchFamily, FamilyApiError, sendChanges } from "./familyApi";
import { EMPTY_DATA } from "./places";
import { diffData, isEmptyChanges } from "./sync";
import type { AppData } from "./types";

/** 家族コードがない人のリスト */
const STORAGE_KEY = "odekake-check:v1";
/** 家族コード */
const FAMILY_CODE_KEY = "odekake-check:family-code";
/** 家族のリストの控え（すぐ表示するため・電波がなくても見られるようにするため） */
const FAMILY_CACHE_KEY = "odekake-check:family-cache";

/** 家族のリストの控え。confirmed は「サーバーと同じだとわかっている状態」 */
type FamilyCache = { data: AppData; confirmed: AppData };

let loaded = false;
let familyCode: string | null = null;
/** 画面に出しているデータ。家族のリストをまだ読み込んでいないときは null */
let cache: AppData | null = null;
/** 家族モードで、サーバーと同じだとわかっている状態。cache との差が「まだ送っていない変更」 */
let confirmed: AppData | null = null;
const listeners = new Set<() => void>();

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // 保存できなくても、画面の上では反映させる
  }
}

function isAppData(v: unknown): v is AppData {
  const d = v as AppData | null;
  return !!d && d.version === 1 && Array.isArray(d.places);
}

function loadLocal(): AppData {
  try {
    const parsed: unknown = JSON.parse(readStorage(STORAGE_KEY) ?? "null");
    if (isAppData(parsed)) return parsed;
  } catch {
    // 読めないときは空のデータから始める
  }
  return EMPTY_DATA;
}

function loadFamilyCache(): FamilyCache | null {
  try {
    const parsed = JSON.parse(readStorage(FAMILY_CACHE_KEY) ?? "null") as FamilyCache | null;
    if (parsed && isAppData(parsed.data) && isAppData(parsed.confirmed)) return parsed;
  } catch {
    // 読めないときは、サーバーから読み込みなおす
  }
  return null;
}

function saveFamilyCache() {
  if (cache && confirmed) {
    writeStorage(FAMILY_CACHE_KEY, JSON.stringify({ data: cache, confirmed } satisfies FamilyCache));
  }
}

function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  familyCode = readStorage(FAMILY_CODE_KEY);
  if (familyCode) {
    const saved = loadFamilyCache();
    cache = saved?.data ?? null;
    confirmed = saved?.confirmed ?? null;
  } else {
    cache = loadLocal();
    confirmed = null;
  }
}

function notify() {
  listeners.forEach((l) => l());
}

function getSnapshot(): AppData | null {
  ensureLoaded();
  return cache;
}

/** サーバーで画面を作るときは、まだデータがないので null */
function getServerSnapshot(): AppData | null {
  return null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // 画面を開いたら、家族モードの自動の読み込みを始める
  if (listeners.size === 1) startAutoRefresh();
  // 別のタブで変わったときも反映する
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === FAMILY_CODE_KEY || e.key === FAMILY_CACHE_KEY) {
      loaded = false;
      ensureLoaded();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
    if (listeners.size === 0) stopAutoRefresh();
  };
}

/** データを更新して保存する */
export function updateData(fn: (data: AppData) => AppData) {
  ensureLoaded();
  // 家族のリストを読み込む前は、変えられない
  if (!cache) return;
  cache = fn(cache);
  if (familyCode) {
    saveFamilyCache();
    notify();
    void flush();
  } else {
    writeStorage(STORAGE_KEY, JSON.stringify(cache));
    notify();
  }
}

/** 保存データを読む。読み込み前（サーバー側・家族のリストの読み込み中）は null */
export function useAppData(): AppData | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

// ---- 家族モード：家族をつくる・家族コード ----

/** 今の家族コード。家族で使っていなければ null、読み込み前（サーバー側）は undefined */
export function useFamilyCode(): string | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => {
      ensureLoaded();
      return familyCode;
    },
    () => undefined,
  );
}

/** 家族モードに切り替える。data は、サーバーと同じだとわかっているリスト */
function enterFamily(code: string, data: AppData) {
  familyCode = code;
  cache = data;
  confirmed = data;
  writeStorage(FAMILY_CODE_KEY, code);
  saveFamilyCache();
  setSyncError(null);
  notify();
}

/**
 * 家族をつくる。今ブラウザにあるリストを、そのまま家族のリストとしてサーバーに引っ越す。
 * ブラウザの中のリストは消さずに残す（あとで家族から抜けたときに使う）。家族コードを返す
 */
export async function createFamilyFromLocal(): Promise<string> {
  ensureLoaded();
  if (familyCode) return familyCode;
  const data: AppData = { ...(cache ?? EMPTY_DATA), setupDone: true };
  const code = await createFamily(data);
  enterFamily(code, data);
  return code;
}

/**
 * 家族コードで家族に入る。家族のリストを読み込めたら、confirm で確かめてから家族モードに切り替える。
 * 切り替えたら true、やめたら false。家族が見つからないときは FamilyApiError（status 404）を投げる
 */
export async function joinFamily(code: string, confirm: () => boolean): Promise<boolean> {
  const data = await fetchFamily(code);
  if (!confirm()) return false;
  enterFamily(code, data);
  return true;
}

/**
 * 家族から抜ける。このスマホから家族コードと家族のリストの控えを消し、
 * 家族をつくる前の、ブラウザの中のリストに戻す（サーバーの家族のリストは消さない）
 */
export function leaveFamily() {
  familyCode = null;
  writeStorage(FAMILY_CODE_KEY, null);
  writeStorage(FAMILY_CACHE_KEY, null);
  cache = loadLocal();
  confirmed = null;
  setSyncError(null);
  notify();
}

// ---- 家族モード：サーバーとのやりとり ----

/** 画面に出す、保存・読み込みのエラー（なければ null） */
let syncError: string | null = null;
const syncListeners = new Set<() => void>();

function setSyncError(message: string | null) {
  if (syncError === message) return;
  syncError = message;
  syncListeners.forEach((l) => l());
}

/** 保存・読み込みのエラーを読む（なければ null） */
export function useSyncError(): string | null {
  return useSyncExternalStore(
    (l) => {
      syncListeners.add(l);
      return () => syncListeners.delete(l);
    },
    () => syncError,
    () => null,
  );
}

function messageOf(e: unknown, action: "保存" | "読み込み"): string {
  if (e instanceof FamilyApiError && e.status === 404) {
    return "家族が見つかりませんでした。家族コードを確かめてください。";
  }
  return action === "保存"
    ? "保存できませんでした。電波のよい所で、もう一度ためしてください。"
    : "最新のリストを読み込めませんでした。電波のよい所で、もう一度ためしてください。";
}

let flushing: Promise<void> | null = null;

/** まだ送っていない変更を、まとめてサーバーに送る（同時には1つだけ動かす） */
function flush(): Promise<void> {
  flushing ??= doFlush().finally(() => {
    flushing = null;
  });
  return flushing;
}

async function doFlush() {
  // 送っているあいだに、さらに変わったら、続けて送る
  while (familyCode && cache && confirmed && cache !== confirmed) {
    const code = familyCode;
    const target = cache;
    const changes = diffData(confirmed, target);
    if (!isEmptyChanges(changes)) {
      try {
        await sendChanges(code, changes);
        // 送っているあいだに家族から抜けた・別の家族に入ったときは、ここでやめる
        if (familyCode !== code) return;
      } catch (e) {
        if (familyCode !== code) return;
        if (e instanceof FamilyApiError && e.status === 409) {
          // ほかの人の変更と重なった（相手が先に行き先を消したなど）。
          // まだ送っていない変更はあきらめ、サーバーの最新に合わせる
          confirmed = cache;
          await loadLatest();
          return;
        }
        setSyncError(messageOf(e, "保存"));
        return;
      }
    }
    confirmed = target;
    saveFamilyCache();
  }
  setSyncError(null);
}

/** サーバーから最新のリストを読み込み、画面に反映する */
async function loadLatest() {
  const code = familyCode;
  if (!code) return;
  const before = cache;
  let latest: AppData;
  try {
    latest = await fetchFamily(code);
  } catch (e) {
    setSyncError(messageOf(e, "読み込み"));
    return;
  }
  // 読み込んでいるあいだに家族が変わった・画面で変えたときは、上書きしない（次の読み込みに任せる）
  if (familyCode !== code || cache !== before) return;
  // 中身が同じなら、画面を描きなおさない
  if (!cache || JSON.stringify(latest) !== JSON.stringify(cache)) cache = latest;
  confirmed = cache;
  saveFamilyCache();
  setSyncError(null);
  notify();
}

let refreshing: Promise<void> | null = null;

/**
 * 家族モードのとき、まだ送っていない変更を送ってから、サーバーの最新を読み込む。
 * 自動の読み込みと、保存できなかったときの「もう一度」ボタンから呼ぶ（同時には1つだけ動かす）
 */
export function refreshFromServer(): Promise<void> {
  refreshing ??= doRefresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function doRefresh() {
  ensureLoaded();
  if (!familyCode) return;
  await flush();
  // 送れていない変更があるうちは、サーバーの古い状態で上書きしない
  if (cache && confirmed && cache !== confirmed) return;
  await loadLatest();
}

// ---- 家族モード：自動の読み込み ----
// 画面が見えているあいだは5秒ごとに最新を読み込む。
// 別のタブやアプリにいるあいだは止め、戻ってきたらすぐに読み込む。

/** 自動で読み込む間隔（ミリ秒） */
const AUTO_REFRESH_MS = 5000;
let refreshTimer: ReturnType<typeof setInterval> | null = null;

/** 家族モードのときだけ読み込む（家族コードがない人は、サーバーに何も送らない） */
function refreshIfFamily() {
  if (familyCode) void refreshFromServer();
}

function startTimer() {
  stopTimer();
  if (document.visibilityState !== "visible") return;
  refreshTimer = setInterval(refreshIfFamily, AUTO_REFRESH_MS);
}

function stopTimer() {
  if (refreshTimer !== null) clearInterval(refreshTimer);
  refreshTimer = null;
}

function onVisibilityChange() {
  if (document.visibilityState === "visible") {
    // 戻ってきたら、すぐに最新にしてから、また5秒ごとに戻す
    refreshIfFamily();
    startTimer();
  } else {
    stopTimer();
  }
}

function startAutoRefresh() {
  ensureLoaded();
  refreshIfFamily();
  startTimer();
  document.addEventListener("visibilitychange", onVisibilityChange);
  // 電波が戻ったときも、すぐに読み込む（送れていなかった変更もここで送る）
  window.addEventListener("online", refreshIfFamily);
}

function stopAutoRefresh() {
  stopTimer();
  document.removeEventListener("visibilitychange", onVisibilityChange);
  window.removeEventListener("online", refreshIfFamily);
}
