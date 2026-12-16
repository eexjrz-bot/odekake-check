import "server-only";

// 家族のデータを、Supabase に読み書きする処理（サーバー側だけで使う）。
import { createHash, randomInt } from "node:crypto";
import type { AppData } from "@/lib/types";
import { fromRows, type Changes, type ItemRow, type PlaceRow } from "@/lib/sync";
import { getSupabase } from "./supabase";

// ---- 家族コード ----

/** 家族コードに使う文字（見まちがえやすい 0・O・1・I・L は使わない） */
const CODE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const CODE_LENGTH = 16;

/** 新しい家族コードを作る（31種類 × 16文字 ≒ 2の79乗通りなので、当てずっぽうでは当たらない） */
function generateCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_CHARS[randomInt(CODE_CHARS.length)];
  return code;
}

/** 入力された家族コードを、ハイフン・空白なし・大文字にそろえる。形がおかしければ null */
export function normalizeCode(raw: string | null): string | null {
  if (!raw) return null;
  const code = raw.replace(/[\s-]/g, "").toUpperCase();
  if (code.length !== CODE_LENGTH) return null;
  for (const c of code) if (!CODE_CHARS.includes(c)) return null;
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
const MAX_POSITION = 10000;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isText = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.length >= 1 && v.length <= max;
const isId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const isIntIn = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

function isPlaceRow(v: unknown): v is PlaceRow {
  return (
    isObject(v) &&
    isId(v.id) &&
    isText(v.name, 100) &&
    isText(v.icon, 16) &&
    isIntIn(v.days, 1, 30) &&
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
    isIntIn(v.position, 0, MAX_POSITION)
  );
}

function isArrayOf<T>(v: unknown, max: number, check: (x: unknown) => x is T): v is T[] {
  return Array.isArray(v) && v.length <= max && v.every(check);
}

/** 家族をつくるときに送られてくるリスト。おかしければ null */
export function parseRows(body: unknown): { places: PlaceRow[]; items: ItemRow[] } | null {
  if (!isObject(body)) return null;
  if (!isArrayOf(body.places, MAX_PLACES, isPlaceRow)) return null;
  if (!isArrayOf(body.items, MAX_ITEMS, isItemRow)) return null;
  // 持ち物は、送られてきた行き先のどれかに入っていること
  const placeIds = new Set(body.places.map((p) => p.id));
  if (!body.items.every((i) => placeIds.has(i.placeId))) return null;
  return { places: body.places, items: body.items };
}

/** 変わったところとして送られてくる値。おかしければ null */
export function parseChanges(body: unknown): Changes | null {
  if (!isObject(body)) return null;
  if (
    isArrayOf(body.upsertPlaces, MAX_PLACES, isPlaceRow) &&
    isArrayOf(body.deletePlaceIds, MAX_PLACES, isId) &&
    isArrayOf(body.upsertItems, MAX_ITEMS, isItemRow) &&
    isArrayOf(body.deleteItemIds, MAX_ITEMS, isId)
  ) {
    return {
      upsertPlaces: body.upsertPlaces,
      deletePlaceIds: body.deletePlaceIds,
      upsertItems: body.upsertItems,
      deleteItemIds: body.deleteItemIds,
    };
  }
  return null;
}

// ---- データベースとの読み書き ----

const placeToDb = (familyId: string, p: PlaceRow) => ({
  family_id: familyId,
  id: p.id,
  name: p.name,
  icon: p.icon,
  days: p.days,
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
  position: i.position,
});

/** 家族のリストを読み込む */
export async function loadFamilyData(familyId: string): Promise<AppData> {
  const sb = getSupabase();
  const [places, items] = await Promise.all([
    sb.from("places").select("id, name, icon, days, position").eq("family_id", familyId),
    sb
      .from("items")
      .select("id, place_id, name, checked, count, unit, per_day, position")
      .eq("family_id", familyId),
  ]);
  if (places.error) throw places.error;
  if (items.error) throw items.error;
  return fromRows(
    places.data,
    items.data.map((i) => ({
      id: i.id,
      placeId: i.place_id,
      name: i.name,
      checked: i.checked,
      count: i.count,
      unit: i.unit,
      perDay: i.per_day,
      position: i.position,
    })),
  );
}

/** 家族をつくり、今のリストをそのまま保存する。家族コードを返す */
export async function createFamily(rows: { places: PlaceRow[]; items: ItemRow[] }): Promise<string> {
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
    });
  } catch (e) {
    // 途中で失敗したら、作りかけの家族を消す（行き先・持ち物もいっしょに消える）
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
    // 23503：持ち物を入れる行き先がない（ほかの人が先に消した）
    if (error.code === "23503") throw new ConflictError();
    throw error;
  };
  // 行き先 → 持ち物の順に追加・更新し、持ち物 → 行き先の順に削除する
  if (c.upsertPlaces.length > 0) {
    const { error } = await sb
      .from("places")
      .upsert(c.upsertPlaces.map((p) => placeToDb(familyId, p)), { onConflict: "family_id,id" });
    check(error);
  }
  if (c.upsertItems.length > 0) {
    const { error } = await sb
      .from("items")
      .upsert(c.upsertItems.map((i) => itemToDb(familyId, i)), { onConflict: "family_id,id" });
    check(error);
  }
  if (c.deleteItemIds.length > 0) {
    const { error } = await sb
      .from("items")
      .delete()
      .eq("family_id", familyId)
      .in("id", c.deleteItemIds);
    check(error);
  }
  if (c.deletePlaceIds.length > 0) {
    const { error } = await sb
      .from("places")
      .delete()
      .eq("family_id", familyId)
      .in("id", c.deletePlaceIds);
    check(error);
  }
}
