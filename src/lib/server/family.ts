import "server-only";

// 家族のデータを、Supabase に読み書きする処理（サーバー側だけで使う）。
import { createHash, randomInt } from "node:crypto";
import type { AppData } from "@/lib/types";
import { CODE_CHARS, CODE_LENGTH } from "@/lib/familyCode";
import {
  fromRows,
  type Changes,
  type ClearRow,
  type ItemRow,
  type MemoRow,
  type PlaceRow,
  type Rows,
  type ShoppingRow,
} from "@/lib/sync";
import { getSupabase } from "./supabase";

// ---- 家族コード ----

/** 新しい家族コードを作る（31種類 × 16文字 ≒ 2の79乗通りなので、当てずっぽうでは当たらない） */
function generateCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_CHARS[randomInt(CODE_CHARS.length)];
  return code;
}

/** 家族コードを、元に戻せない形（ハッシュ）にする。データベースにはこちらだけを保存する */
function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

/** 家族コードから家族の id を探す。見つからなければ null */
export async function findFamilyId(code: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from("families")
    .select("id")
    .eq("code_hash", hashCode(code))
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

// ---- 送られてきた値の確認 ----

const MAX_PLACES = 100;
const MAX_ITEMS = 3000;
const MAX_SHOPPING = 200;
const MAX_POSITION = 10000;
/** 長さの上限（画面の入力欄の上限と合わせる） */
const MAX_BAG_LENGTH = 30;
const MAX_MEMO_LENGTH = 500;
const MAX_DEVICE_NAME_LENGTH = 20;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isText = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.length >= 1 && v.length <= max;
const isId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const isIntIn = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
/** スマホの名前（付けていないときは空文字） */
const isDeviceName = (v: unknown): v is string =>
  typeof v === "string" && v.length <= MAX_DEVICE_NAME_LENGTH;
/** 日時（ISO 形式） */
const isDate = (v: unknown): v is string =>
  typeof v === "string" && v.length <= 40 && !Number.isNaN(Date.parse(v));

function isPlaceRow(v: unknown): v is PlaceRow {
  return (
    isObject(v) &&
    isId(v.id) &&
    isText(v.name, 100) &&
    isText(v.icon, 16) &&
    isIntIn(v.days, 1, 30) &&
    // 今までの画面から送られてくるときは bag がないので、なしでも受け付ける
    (v.bag === undefined || v.bag === null || isText(v.bag, MAX_BAG_LENGTH)) &&
    isIntIn(v.position, 0, MAX_POSITION)
  );
}

function isItemRow(v: unknown): v is ItemRow {
  return (
    isObject(v) &&
    isId(v.id) &&
    isId(v.placeId) &&
    isText(v.name, 100) &&
    typeof v.checked === "boolean" &&
    (v.count === null || isIntIn(v.count, 1, 999)) &&
    (v.unit === null || isText(v.unit, 20)) &&
    typeof v.perDay === "boolean" &&
    // 今までの画面から送られてくるときは perNight がないので、なしでも受け付ける
    (v.perNight === undefined || typeof v.perNight === "boolean") &&
    !(v.perDay && v.perNight) &&
    isIntIn(v.position, 0, MAX_POSITION)
  );
}

function isMemoRow(v: unknown): v is MemoRow {
  return (
    isObject(v) &&
    isId(v.placeId) &&
    isText(v.text, MAX_MEMO_LENGTH) &&
    isId(v.byDevice) &&
    isDeviceName(v.byName) &&
    isDate(v.updatedAt)
  );
}

function isClearRow(v: unknown): v is ClearRow {
  return (
    isObject(v) &&
    isId(v.placeId) &&
    isId(v.byDevice) &&
    isDeviceName(v.byName) &&
    isDate(v.clearedAt)
  );
}

function isShoppingRow(v: unknown): v is ShoppingRow {
  // 「買った」の3つは、今までの画面から送られてくるときはないので、なしでも受け付ける
  const notBought = (x: unknown) => x === null || x === undefined;
  return (
    isObject(v) &&
    isId(v.id) &&
    isText(v.name, 100) &&
    isId(v.byDevice) &&
    isDeviceName(v.byName) &&
    isDate(v.addedAt) &&
    // 3つともなし（まだ買っていない）か、3つともある（買った）か
    ((notBought(v.boughtByDevice) && notBought(v.boughtByName) && notBought(v.boughtAt)) ||
      (isId(v.boughtByDevice) && isDeviceName(v.boughtByName) && isDate(v.boughtAt)))
  );
}

function isArrayOf<T>(v: unknown, max: number, check: (x: unknown) => x is T): v is T[] {
  return Array.isArray(v) && v.length <= max && v.every(check);
}

/**
 * 配列を読む。今までの画面から送られてくるときは、新しく増えた項目がないので、ないときは空の配列にする。
 * 形がおかしければ null
 */
function arrayOf<T>(v: unknown, max: number, check: (x: unknown) => x is T): T[] | null {
  if (v === undefined) return [];
  return isArrayOf(v, max, check) ? v : null;
}

/**
 * bag がない（今までの画面から送られてきた）行き先は、bag なしとしてそろえる。
 * 古い画面を開いたままの人が行き先を変えると、その行き先のバッグは消える（開き直せば直る）
 */
const withBag = (p: PlaceRow): PlaceRow => ({ ...p, bag: p.bag ?? null });

/**
 * perNight がない（今までの画面から送られてきた）持ち物は、「1泊あたり」ではないものとしてそろえる。
 * 古い画面を開いたままの人が持ち物を変えると、その持ち物の「1泊あたり」は外れる（開き直せば直る）
 */
const withNight = (i: ItemRow): ItemRow => ({ ...i, perNight: i.perNight ?? false });

/**
 * 「買った」の3つがない（今までの画面から送られてきた）買い足すものは、まだ買っていないものとしてそろえる。
 * 今までの画面は「買った」で行を消すので、買った記録を上書きして消すことはない
 */
const withBought = (s: ShoppingRow): ShoppingRow => ({
  ...s,
  boughtByDevice: s.boughtByDevice ?? null,
  boughtByName: s.boughtByName ?? null,
  boughtAt: s.boughtAt ?? null,
});

/** 家族をつくるときに送られてくるリスト。おかしければ null */
export function parseRows(body: unknown): Rows | null {
  if (!isObject(body)) return null;
  if (!isArrayOf(body.places, MAX_PLACES, isPlaceRow)) return null;
  if (!isArrayOf(body.items, MAX_ITEMS, isItemRow)) return null;
  const memos = arrayOf(body.memos, MAX_PLACES, isMemoRow);
  const clears = arrayOf(body.clears, MAX_PLACES, isClearRow);
  const shopping = arrayOf(body.shopping, MAX_SHOPPING, isShoppingRow);
  if (!memos || !clears || !shopping) return null;
  // 持ち物・メモ・クリアは、送られてきた行き先のどれかに入っていること
  const placeIds = new Set(body.places.map((p) => p.id));
  const inPlace = (r: { placeId: string }) => placeIds.has(r.placeId);
  if (!body.items.every(inPlace) || !memos.every(inPlace) || !clears.every(inPlace)) return null;
  return {
    places: body.places.map(withBag),
    items: body.items.map(withNight),
    memos,
    clears,
    shopping: shopping.map(withBought),
  };
}

/** 変わったところとして送られてくる値。おかしければ null */
export function parseChanges(body: unknown): Changes | null {
  if (!isObject(body)) return null;
  const c = {
    upsertPlaces: arrayOf(body.upsertPlaces, MAX_PLACES, isPlaceRow),
    deletePlaceIds: arrayOf(body.deletePlaceIds, MAX_PLACES, isId),
    upsertItems: arrayOf(body.upsertItems, MAX_ITEMS, isItemRow),
    deleteItemIds: arrayOf(body.deleteItemIds, MAX_ITEMS, isId),
    upsertMemos: arrayOf(body.upsertMemos, MAX_PLACES, isMemoRow),
    deleteMemoPlaceIds: arrayOf(body.deleteMemoPlaceIds, MAX_PLACES, isId),
    upsertClears: arrayOf(body.upsertClears, MAX_PLACES, isClearRow),
    deleteClearPlaceIds: arrayOf(body.deleteClearPlaceIds, MAX_PLACES, isId),
    upsertShopping: arrayOf(body.upsertShopping, MAX_SHOPPING, isShoppingRow),
    deleteShoppingIds: arrayOf(body.deleteShoppingIds, MAX_SHOPPING, isId),
  };
  // 今までからある4つは、かならず送られてくる
  const required = [body.upsertPlaces, body.deletePlaceIds, body.upsertItems, body.deleteItemIds];
  if (required.some((v) => v === undefined)) return null;
  if (Object.values(c).some((v) => v === null)) return null;
  const changes = c as Changes;
  return {
    ...changes,
    upsertPlaces: changes.upsertPlaces.map(withBag),
    upsertItems: changes.upsertItems.map(withNight),
    upsertShopping: changes.upsertShopping.map(withBought),
  };
}

// ---- データベースとの読み書き ----

const placeToDb = (familyId: string, p: PlaceRow) => ({
  family_id: familyId,
  id: p.id,
  name: p.name,
  icon: p.icon,
  days: p.days,
  bag: p.bag,
  position: p.position,
});

const itemToDb = (familyId: string, i: ItemRow) => ({
  family_id: familyId,
  place_id: i.placeId,
  id: i.id,
  name: i.name,
  checked: i.checked,
  count: i.count,
  unit: i.unit,
  per_day: i.perDay,
  per_night: i.perNight,
  position: i.position,
});

const memoToDb = (familyId: string, m: MemoRow) => ({
  family_id: familyId,
  place_id: m.placeId,
  text: m.text,
  by_device: m.byDevice,
  by_name: m.byName,
  updated_at: m.updatedAt,
});

const clearToDb = (familyId: string, c: ClearRow) => ({
  family_id: familyId,
  place_id: c.placeId,
  by_device: c.byDevice,
  by_name: c.byName,
  cleared_at: c.clearedAt,
});

const shoppingToDb = (familyId: string, s: ShoppingRow) => ({
  family_id: familyId,
  id: s.id,
  name: s.name,
  by_device: s.byDevice,
  by_name: s.byName,
  added_at: s.addedAt,
  bought_by_device: s.boughtByDevice,
  bought_by_name: s.boughtByName,
  bought_at: s.boughtAt,
});

/**
 * データベースから読んだ日時を、ブラウザで作る形（例：2026-12-21T01:00:00.000Z）にそろえる。
 * データベースは「+00:00」の形で返すので、そろえないと「新しいメモ」の判定などがずれる
 */
const isoDate = (v: string) => new Date(v).toISOString();

/** 家族のリストを読み込む */
export async function loadFamilyData(familyId: string): Promise<AppData> {
  const sb = getSupabase();
  const [places, items, memos, clears, shopping] = await Promise.all([
    sb.from("places").select("id, name, icon, days, bag, position").eq("family_id", familyId),
    sb
      .from("items")
      .select("id, place_id, name, checked, count, unit, per_day, per_night, position")
      .eq("family_id", familyId),
    sb
      .from("place_memos")
      .select("place_id, text, by_device, by_name, updated_at")
      .eq("family_id", familyId),
    sb.from("place_clears").select("place_id, by_device, by_name, cleared_at").eq("family_id", familyId),
    sb
      .from("shopping_items")
      .select("id, name, by_device, by_name, added_at, bought_by_device, bought_by_name, bought_at")
      .eq("family_id", familyId),
  ]);
  for (const r of [places, items, memos, clears, shopping]) if (r.error) throw r.error;
  return fromRows({
    places: places.data!,
    items: items.data!.map((i) => ({
      id: i.id,
      placeId: i.place_id,
      name: i.name,
      checked: i.checked,
      count: i.count,
      unit: i.unit,
      perDay: i.per_day,
      perNight: i.per_night,
      position: i.position,
    })),
    memos: memos.data!.map((m) => ({
      placeId: m.place_id,
      text: m.text,
      byDevice: m.by_device,
      byName: m.by_name,
      updatedAt: isoDate(m.updated_at),
    })),
    clears: clears.data!.map((c) => ({
      placeId: c.place_id,
      byDevice: c.by_device,
      byName: c.by_name,
      clearedAt: isoDate(c.cleared_at),
    })),
    shopping: shopping.data!.map((s) => ({
      id: s.id,
      name: s.name,
      byDevice: s.by_device,
      byName: s.by_name,
      addedAt: isoDate(s.added_at),
      boughtByDevice: s.bought_by_device,
      boughtByName: s.bought_by_name,
      boughtAt: s.bought_at === null ? null : isoDate(s.bought_at),
    })),
  });
}

/** 家族をつくり、今のリストをそのまま保存する。家族コードを返す */
export async function createFamily(rows: Rows): Promise<string> {
  const sb = getSupabase();
  const code = generateCode();
  const { data, error } = await sb
    .from("families")
    .insert({ code_hash: hashCode(code) })
    .select("id")
    .single();
  if (error) throw error;
  try {
    await applyChanges(data.id, {
      upsertPlaces: rows.places,
      deletePlaceIds: [],
      upsertItems: rows.items,
      deleteItemIds: [],
      upsertMemos: rows.memos,
      deleteMemoPlaceIds: [],
      upsertClears: rows.clears,
      deleteClearPlaceIds: [],
      upsertShopping: rows.shopping,
      deleteShoppingIds: [],
    });
  } catch (e) {
    // 途中で失敗したら、作りかけの家族を消す（行き先・持ち物などもいっしょに消える）
    await sb.from("families").delete().eq("id", data.id);
    throw e;
  }
  return code;
}

/** 「行き先がほかの人に消されていた」など、ほかの人の変更と重なったときのエラー */
export class ConflictError extends Error {}

/** 変わったところを保存する。どの行も、この家族のものとして保存する */
export async function applyChanges(familyId: string, c: Changes): Promise<void> {
  const sb = getSupabase();
  const check = (error: { code?: string } | null) => {
    if (!error) return;
    // 23503：持ち物・メモ・クリアを入れる行き先がない（ほかの人が先に消した）
    if (error.code === "23503") throw new ConflictError();
    throw error;
  };
  const upsert = async (table: string, rows: Record<string, unknown>[], onConflict: string) => {
    if (rows.length === 0) return;
    const { error } = await sb.from(table).upsert(rows, { onConflict });
    check(error);
  };
  const remove = async (table: string, column: string, ids: string[]) => {
    if (ids.length === 0) return;
    const { error } = await sb.from(table).delete().eq("family_id", familyId).in(column, ids);
    check(error);
  };
  // 行き先 → 持ち物・メモ・クリアの順に追加・更新し、持ち物・メモ・クリア → 行き先の順に削除する
  await upsert("places", c.upsertPlaces.map((p) => placeToDb(familyId, p)), "family_id,id");
  await upsert("items", c.upsertItems.map((i) => itemToDb(familyId, i)), "family_id,id");
  await upsert("place_memos", c.upsertMemos.map((m) => memoToDb(familyId, m)), "family_id,place_id");
  await upsert("place_clears", c.upsertClears.map((x) => clearToDb(familyId, x)), "family_id,place_id");
  await upsert("shopping_items", c.upsertShopping.map((x) => shoppingToDb(familyId, x)), "family_id,id");
  await remove("items", "id", c.deleteItemIds);
  await remove("place_memos", "place_id", c.deleteMemoPlaceIds);
  await remove("place_clears", "place_id", c.deleteClearPlaceIds);
  await remove("shopping_items", "id", c.deleteShoppingIds);
  await remove("places", "id", c.deletePlaceIds);
}
