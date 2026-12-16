// ブラウザから、家族の API（サーバー）を呼ぶ部分。
// ブラウザは Supabase に直接つながらず、かならずこの API を通す。
import { FAMILY_CODE_HEADER, toRows, type Changes } from "./sync";
import type { AppData } from "./types";

/** API がエラーを返したとき。status で原因を見分ける（404：家族がない、409：ほかの人の変更と重なった） */
export class FamilyApiError extends Error {
  constructor(public status: number) {
    super(`family api error ${status}`);
  }
}

async function call<T>(path: string, init: RequestInit = {}, code?: string): Promise<T> {
  const headers = new Headers(init.headers);
  if (code) headers.set(FAMILY_CODE_HEADER, code);
  if (init.body) headers.set("content-type", "application/json");
  const res = await fetch(path, { ...init, headers, cache: "no-store" });
  if (!res.ok) throw new FamilyApiError(res.status);
  return (await res.json()) as T;
}

/** 家族のリストを読み込む */
export async function fetchFamily(code: string): Promise<AppData> {
  return (await call<{ data: AppData }>("/api/family", {}, code)).data;
}

/** 変わったところを保存する */
export async function sendChanges(code: string, changes: Changes): Promise<void> {
  await call("/api/family/changes", { method: "POST", body: JSON.stringify(changes) }, code);
}

/** 家族をつくる。今のリストをそのまま送り、家族コードを受け取る */
export async function createFamily(data: AppData): Promise<string> {
  return (await call<{ code: string }>("/api/family", { method: "POST", body: JSON.stringify(toRows(data)) }))
    .code;
}
