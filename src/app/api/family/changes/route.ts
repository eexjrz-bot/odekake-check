// 変わった行き先・持ち物を保存する入り口
import { normalizeCode } from "@/lib/familyCode";
import { FAMILY_CODE_HEADER } from "@/lib/sync";
import {
  applyChanges,
  ConflictError,
  findFamilyId,
  parseChanges,
} from "@/lib/server/family";
import { errorResponse, readJson } from "../respond";

export async function POST(request: Request) {
  try {
    const code = normalizeCode(request.headers.get(FAMILY_CODE_HEADER));
    const familyId = code && (await findFamilyId(code));
    if (!familyId) return errorResponse(404, "家族が見つかりません");
    const changes = parseChanges(await readJson(request));
    if (!changes) return errorResponse(400, "送られてきた変更の形がおかしいです");
    await applyChanges(familyId, changes);
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof ConflictError) return errorResponse(409, "ほかの人の変更と重なりました");
    return errorResponse(500, "保存できませんでした", e);
  }
}
