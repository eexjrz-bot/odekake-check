// 家族のリストの読み込み（GET）と、家族をつくる（POST）入り口
import { normalizeCode } from "@/lib/familyCode";
import { FAMILY_CODE_HEADER } from "@/lib/sync";
import {
  createFamily,
  findFamilyId,
  loadFamilyData,
  parseRows,
} from "@/lib/server/family";
import { errorResponse, readJson } from "./respond";

/** 家族のリストを読み込む。家族コードはヘッダーで受け取る */
export async function GET(request: Request) {
  try {
    const code = normalizeCode(request.headers.get(FAMILY_CODE_HEADER));
    const familyId = code && (await findFamilyId(code));
    if (!familyId) return errorResponse(404, "家族が見つかりません");
    return Response.json({ data: await loadFamilyData(familyId) });
  } catch (e) {
    return errorResponse(500, "読み込めませんでした", e);
  }
}

/** 家族をつくる。今のリストを受け取って保存し、家族コードを返す */
export async function POST(request: Request) {
  try {
    const rows = parseRows(await readJson(request));
    if (!rows) return errorResponse(400, "送られてきたリストの形がおかしいです");
    const code = await createFamily(rows);
    return Response.json({ code });
  } catch (e) {
    return errorResponse(500, "家族をつくれませんでした", e);
  }
}
