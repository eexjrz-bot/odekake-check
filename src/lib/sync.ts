// 家族で使うときの、ブラウザとサーバーのあいだのデータの形。
// ブラウザでもサーバーでも使う（どちらにも秘密の値は出てこない）。
import type { AppData, Item, Place, ShoppingItem } from "./types";

/** データベースの places テーブルの1行（family_id はサーバーが付ける） */
export type PlaceRow = {
  id: string;
  name: string;
  icon: string;
  days: number;
  bag: string | null;
  position: number;
};

/** データベースの items テーブルの1行（family_id はサーバーが付ける） */
export type ItemRow = {
  id: string;
  placeId: string;
  name: string;
  checked: boolean;
  count: number | null;
  unit: string | null;
  perDay: boolean;
  perNight: boolean;
  position: number;
};

/**
 * データベースの place_memos テーブルの1行（行き先1つにつき1行）。
 * メモとクリアの記録を places とは別のテーブルにしているのは、変わった行だけを送るしくみで、
 * 「相手がメモを書いた直後に自分がクリアした」ときなどに、古いメモで上書きしないようにするため
 */
export type MemoRow = {
  placeId: string;
  text: string;
  byDevice: string;
  byName: string;
  updatedAt: string;
};

/** データベースの place_clears テーブルの1行（行き先1つにつき1行） */
export type ClearRow = {
  placeId: string;
  byDevice: string;
  byName: string;
  clearedAt: string;
};

/** データベースの shopping_items テーブルの1行（家族全体で1つの一覧） */
export type ShoppingRow = {
  id: string;
  name: string;
  byDevice: string;
  byName: string;
  addedAt: string;
  /** だれが・いつ買ったか。まだ買っていないときは3つとも null */
  boughtByDevice: string | null;
  boughtByName: string | null;
  boughtAt: string | null;
};

/** 画面で使うデータを、データベースの行の形にしたもの */
export type Rows = {
  places: PlaceRow[];
  items: ItemRow[];
  memos: MemoRow[];
  clears: ClearRow[];
  shopping: ShoppingRow[];
};

/** サーバーに送る「変わったところ」 */
export type Changes = {
  upsertPlaces: PlaceRow[];
  deletePlaceIds: string[];
  upsertItems: ItemRow[];
  deleteItemIds: string[];
  upsertMemos: MemoRow[];
  /** メモを消した行き先の id */
  deleteMemoPlaceIds: string[];
  upsertClears: ClearRow[];
  deleteClearPlaceIds: string[];
  upsertShopping: ShoppingRow[];
  deleteShoppingIds: string[];
};

/** 家族コードを送るときのヘッダーの名前（URL に入れるとサーバーの記録に残るため） */
export const FAMILY_CODE_HEADER = "x-family-code";

function placeRow(place: Place, position: number): PlaceRow {
  return {
    id: place.id,
    name: place.name,
    icon: place.icon,
    days: place.days ?? 1,
    bag: place.bag ?? null,
    position,
  };
}

function itemRow(item: Item, placeId: string, position: number): ItemRow {
  return {
    id: item.id,
    placeId,
    name: item.name,
    checked: item.checked,
    count: item.count ?? null,
    unit: item.unit ?? null,
    perDay: item.perDay ?? false,
    perNight: item.perNight ?? false,
    position,
  };
}

function shoppingRow(s: ShoppingItem): ShoppingRow {
  return {
    id: s.id,
    name: s.name,
    byDevice: s.by.deviceId,
    byName: s.by.name,
    addedAt: s.addedAt,
    boughtByDevice: s.bought?.by.deviceId ?? null,
    boughtByName: s.bought?.by.name ?? null,
    boughtAt: s.bought?.at ?? null,
  };
}

/** 画面で使うデータを、データベースの行の形にする */
export function toRows(data: AppData): Rows {
  return {
    places: data.places.map(placeRow),
    items: data.places.flatMap((p) => p.items.map((item, i) => itemRow(item, p.id, i))),
    memos: data.places.flatMap((p) =>
      p.memo
        ? [
            {
              placeId: p.id,
              text: p.memo.text,
              byDevice: p.memo.by.deviceId,
              byName: p.memo.by.name,
              updatedAt: p.memo.updatedAt,
            },
          ]
        : [],
    ),
    clears: data.places.flatMap((p) =>
      p.lastClear
        ? [
            {
              placeId: p.id,
              byDevice: p.lastClear.by.deviceId,
              byName: p.lastClear.by.name,
              clearedAt: p.lastClear.at,
            },
          ]
        : [],
    ),
    shopping: (data.shopping ?? []).map(shoppingRow),
  };
}

/** データベースの行を、画面で使うデータの形にもどす */
export function fromRows(rows: Rows): AppData {
  const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
  const memos = new Map(rows.memos.map((m) => [m.placeId, m]));
  const clears = new Map(rows.clears.map((c) => [c.placeId, c]));
  return {
    version: 1,
    // 家族のリストは、はじめての行き先選びを終えたものとして扱う
    setupDone: true,
    places: [...rows.places].sort(byPosition).map((p) => {
      const memo = memos.get(p.id);
      const clear = clears.get(p.id);
      return {
        id: p.id,
        name: p.name,
        icon: p.icon,
        days: p.days,
        ...(p.bag !== null && { bag: p.bag }),
        ...(memo && {
          memo: {
            text: memo.text,
            by: { deviceId: memo.byDevice, name: memo.byName },
            updatedAt: memo.updatedAt,
          },
        }),
        ...(clear && {
          lastClear: { by: { deviceId: clear.byDevice, name: clear.byName }, at: clear.clearedAt },
        }),
        items: rows.items
          .filter((i) => i.placeId === p.id)
          .sort(byPosition)
          .map((i) => ({
            id: i.id,
            name: i.name,
            checked: i.checked,
            ...(i.count !== null && { count: i.count }),
            ...(i.unit !== null && { unit: i.unit }),
            perDay: i.perDay,
            perNight: i.perNight,
          })),
      };
    }),
    // 買い足すものは、足した順に並べる
    shopping: [...rows.shopping]
      .sort((a, b) => a.addedAt.localeCompare(b.addedAt) || a.id.localeCompare(b.id))
      .map((s) => ({
        id: s.id,
        name: s.name,
        by: { deviceId: s.byDevice, name: s.byName },
        addedAt: s.addedAt,
        ...(s.boughtByDevice !== null &&
          s.boughtAt !== null && {
            bought: { by: { deviceId: s.boughtByDevice, name: s.boughtByName ?? "" }, at: s.boughtAt },
          }),
      })),
  };
}

/**
 * 前のデータと新しいデータをくらべて、変わった行だけを取り出す。
 * 変わった行だけを送るので、2人が別々の持ち物をチェックしても、互いに上書きしない
 */
export function diffData(prev: AppData, next: AppData): Changes {
  const before = toRows(prev);
  const after = toRows(next);
  const byId = (r: { id: string }) => r.id;
  const byPlace = (r: { placeId: string }) => r.placeId;
  return {
    upsertPlaces: changedRows(before.places, after.places, byId),
    deletePlaceIds: removedKeys(before.places, after.places, byId),
    upsertItems: changedRows(before.items, after.items, byId),
    deleteItemIds: removedKeys(before.items, after.items, byId),
    upsertMemos: changedRows(before.memos, after.memos, byPlace),
    deleteMemoPlaceIds: removedKeys(before.memos, after.memos, byPlace),
    upsertClears: changedRows(before.clears, after.clears, byPlace),
    deleteClearPlaceIds: removedKeys(before.clears, after.clears, byPlace),
    upsertShopping: changedRows(before.shopping, after.shopping, byId),
    deleteShoppingIds: removedKeys(before.shopping, after.shopping, byId),
  };
}

function changedRows<T>(before: T[], after: T[], key: (r: T) => string): T[] {
  const old = new Map(before.map((r) => [key(r), JSON.stringify(r)]));
  return after.filter((r) => old.get(key(r)) !== JSON.stringify(r));
}

function removedKeys<T>(before: T[], after: T[], key: (r: T) => string): string[] {
  const keys = new Set(after.map(key));
  return before.map(key).filter((k) => !keys.has(k));
}

export function isEmptyChanges(c: Changes): boolean {
  return Object.values(c).every((list: unknown[]) => list.length === 0);
}
