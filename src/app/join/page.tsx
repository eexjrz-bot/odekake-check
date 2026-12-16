"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { FamilyApiError } from "@/lib/familyApi";
import { formatCode, normalizeCode } from "@/lib/familyCode";
import { joinFamily, useAppData, useFamilyCode } from "@/lib/store";

/** 家族に入る（家族コードの入力。招待リンク /join#コード から開いたときは入力ずみ） */
export default function JoinPage() {
  const router = useRouter();
  const data = useAppData();
  const currentCode = useFamilyCode();
  const [input, setInput] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 招待リンクの「#」のうしろにあるコードを、入力欄に入れる。
  // 読み取ったら、アドレス欄からは消しておく（画面を見せたときなどにコードが見えないように）
  useEffect(() => {
    const fromLink = normalizeCode(decodeURIComponent(window.location.hash.slice(1)));
    if (!fromLink) return;
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- アドレス欄はブラウザでしか読めないので、開いた直後に1回だけ入れる
    setInput(formatCode(fromLink));
  }, []);

  const code = normalizeCode(input);
  const alreadyJoined = !!code && code === currentCode;

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code) {
      setError("家族コードは16文字です。もう一度確かめてください。");
      return;
    }
    if (alreadyJoined) {
      router.replace("/");
      return;
    }
    // 今のリストが使われなくなることを、切り替える前に確かめるための文
    const message = currentCode
      ? "今入っている家族から抜けて、この家族に入りますか？\n今の家族のリストは、このスマホに出なくなります。"
      : data && data.places.length > 0
        ? `この家族のリストに切り替えますか？\n\nこのスマホで今使っているリスト（行き先 ${data.places.length}個）は使わなくなります。消えはしないので、家族から抜けると戻ります。`
        : null;

    setJoining(true);
    setError(null);
    try {
      // 家族が見つかってから確かめる（見つからないコードで確認を出さないため）
      const joined = await joinFamily(code, () => !message || window.confirm(message));
      if (joined) router.replace("/");
      else setJoining(false);
    } catch (err) {
      setError(
        err instanceof FamilyApiError && err.status === 404
          ? "この家族コードの家族は見つかりませんでした。コードをもう一度確かめてください。"
          : "家族に入れませんでした。電波のよい所で、もう一度ためしてください。",
      );
      setJoining(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pb-10 pt-4">
      <BackLink />
      <h1 className="mt-2 text-2xl font-bold">👨‍👩‍👧 家族に入る</h1>
      <p className="mt-4 leading-relaxed">
        家族からもらった家族コードを入れると、家族と同じ行き先・持ち物・チェックを見られるようになります。
      </p>

      <form onSubmit={join} className="mt-6">
        <label htmlFor="family-code" className="text-base font-bold">
          家族コード（16文字）
        </label>
        <input
          id="family-code"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError(null);
          }}
          placeholder="例：K7QM-3XRP-9WTH-D2VN"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-describedby={error ? "join-error" : undefined}
          className="mt-1 min-h-14 w-full rounded-xl border-2 border-stone-300 bg-white px-3 text-center font-mono text-xl tracking-wider focus:border-orange-400 focus:outline-none"
        />
        {error && (
          <p id="join-error" role="alert" className="mt-3 rounded-xl bg-amber-100 p-3 text-amber-950">
            ⚠️ {error}
          </p>
        )}
        {alreadyJoined && (
          <p className="mt-3 rounded-xl bg-green-100 p-3 text-green-900">✓ この家族には、もう入っています。</p>
        )}
        <button
          type="submit"
          disabled={joining || !input.trim()}
          className="mt-6 min-h-14 w-full rounded-full bg-orange-500 text-lg font-bold text-white transition active:scale-95 disabled:bg-stone-300"
        >
          {joining ? "入っています…" : alreadyJoined ? "行き先の一覧へ" : "この家族に入る"}
        </button>
      </form>
    </main>
  );
}
