// API の返事をそろえるための小さな道具

/** エラーの返事。くわしい原因はサーバーの記録にだけ出し、ブラウザには出さない */
export function errorResponse(status: number, message: string, cause?: unknown) {
  if (cause) console.error(message, cause);
  return Response.json({ error: message }, { status });
}

/** 中身が JSON でないときは null を返す */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
