// 家族で使うときの、ブラウザとサーバーのあいだのデータの形。
// ブラウザでもサーバーでも使う（どちらにも秘密の値は出てこない）。
import type { AppData, Item, Place } from "./types";

/** データベースの places テーブルの1行（family_id はサーバーが付ける） */
export type PlaceRow = {
  id: string;
  name: string;
  icon: string;
  days: number;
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
  position: number;
};

/** サーバーに送る「変わったところ」 */
export type Changes = {
  upsertPlaces: PlaceRow[];
  deletePlaceIds: string[];
  upsertItems: ItemRow[];
  deleteItemIds: string[];
};

/** 家族コードを送るときのヘッダーの名前（URL に入れるとサーバーの記録に残るため） */
export const FAMILY_CODE_HEADER = "x-family-code";

function placeRow(place: Place, position: number): PlaceRow {
  return { id: place.id, name: place.name, icon: place.icon, days: place.days ?? 1, position };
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
    position,
  };
}

/** 画面で使うデータを、データベースの行の形にする */
export function toRows(data: AppData): { places: PlaceRow[]; items: ItemRow[] } {
  return {
    places: data.places.map(placeRow),
    items: data.places.flatMap((p) => p.items.map((item, i) => itemRow(item, p.id, i))),
  };
}

/** データベースの行を、画面で使うデータの形にもどす */
export function fromRows(places: PlaceRow[], items: ItemRow[]): AppData {
  const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
  return {
    version: 1,
    // 家族のリストは、はじめての行き先選びを終えたものとして扱う
    setupDone: true,
    places: [...places].sort(byPosition).map((p) => ({
      id: p.id,
      name: p.name,
      icon: p.icon,
      days: p.days,
      items: items
        .filter((i) => i.placeId === p.id)
        .sort(byPosition)
        .map((i) => ({
          id: i.id,
          name: i.name,
          checked: i.checked,
          ...(i.count !== null && { count: i.count }),
          ...(i.unit !== null && { unit: i.unit }),
          perDay: i.perDay,
        })),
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
  return {
    upsertPlaces: changedRows(before.places, after.places),
    deletePlaceIds: removedIds(before.places, after.places),
    upsertItems: changedRows(before.items, after.items),
    deleteItemIds: removedIds(before.items, after.items),
  };
}

function changedRows<T extends { id: string }>(before: T[], after: T[]): T[] {
  const old = new Map(before.map((r) => [r.id, JSON.stringify(r)]));
  return after.filter((r) => old.get(r.id) !== JSON.stringify(r));
}

function removedIds(before: { id: string }[], after: { id: string }[]): string[] {
  const ids = new Set(after.map((r) => r.id));
  return before.filter((r) => !ids.has(r.id)).map((r) => r.id);
}

export function isEmptyChanges(c: Changes): boolean {
  return (
    c.upsertPlaces.length === 0 &&
    c.deletePlaceIds.length === 0 &&
    c.upsertItems.length === 0 &&
    c.deleteItemIds.length === 0
  );
}
