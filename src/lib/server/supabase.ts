import "server-only";

// Supabase（データベースのサービス）につなぐしくみ。サーバー側だけで使う。
// 秘密のキーを使うので、RLS をすり抜けて読み書きできる。
// そのため、このファイルはブラウザ用のコードから読み込めないようにしている（server-only）。
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * SUPABASE_URL を「https://〇〇.supabase.co」の形にそろえる。
 * 最後に「/」や「/rest/v1/」が付いていても取り除く（付いているとつながらないため）
 */
export function normalizeSupabaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
}

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error(
      "SUPABASE_URL と SUPABASE_SECRET_KEY を .env.local（本番は Vercel の環境変数）に入れてください",
    );
  }
  client = createClient(normalizeSupabaseUrl(url), key, {
    // ログインは使わないので、ログイン状態の保存などは止める
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
