// 家族コードの形をそろえる処理。ブラウザ（コードの入力・表示）でもサーバーでも使う。

/** 家族コードに使う文字（見まちがえやすい 0・O・1・I・L は使わない） */
export const CODE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const CODE_LENGTH = 16;

/** 入力された家族コードを、ハイフン・空白なし・大文字にそろえる。形がおかしければ null */
export function normalizeCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.replace(/[\s-]/g, "").toUpperCase();
  if (code.length !== CODE_LENGTH) return null;
  for (const c of code) if (!CODE_CHARS.includes(c)) return null;
  return code;
}

/** 読みやすいように、4文字ずつハイフンで区切る（例：K7QM-3XRP-9WTH-D2VN） */
export function formatCode(code: string): string {
  return code.match(/.{1,4}/g)?.join("-") ?? code;
}

/** 招待リンク。コードは「#」のうしろに入れるので、サーバーには送られず記録にも残らない */
export function inviteUrl(origin: string, code: string): string {
  return `${origin}/join#${formatCode(code)}`;
}
