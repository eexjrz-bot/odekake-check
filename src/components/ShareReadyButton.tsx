"use client";

import { useState } from "react";
import { useDevice } from "@/lib/device";
import { progress } from "@/lib/places";
import { useFamilyCode } from "@/lib/store";
import type { Place } from "@/lib/types";

/** 送る文（例：「🎉 公園の準備ができたよ！（持ち物 12 / 12 そろった）— ママ」） */
function readyMessage(place: Place, name: string): string {
  const { total } = progress(place);
  const from = name ? `\n— ${name}` : "";
  return `🎉 ${place.name}の準備ができたよ！（持ち物 ${total} / ${total} そろった）${from}`;
}

/**
 * 「準備できたよ」を家族に送るボタン。
 * 家族で使っていて、全部そろっていて、最後にクリアしたのがこのスマホのときだけ出す。
 * スマホの共有機能（LINE などを選べる）で送る。共有機能がないパソコンでは、文をコピーする
 */
export function ShareReadyButton({ place }: { place: Place }) {
  const device = useDevice();
  const inFamily = !!useFamilyCode();
  const [result, setResult] = useState<"sent" | "copied" | null>(null);

  if (!inFamily || !device || place.lastClear?.by.deviceId !== device.id) return null;

  const send = async () => {
    const text = readyMessage(place, device.name);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text });
        setResult("sent");
      } catch {
        // 送るのをやめたときなどは何もしない
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      // コピーできないブラウザでは、文を選んで自分でコピーしてもらう
      window.prompt("この文をコピーして、家族に送ってください", text);
    }
  };

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={send}
        className="min-h-14 w-full rounded-3xl bg-green-700 px-4 py-2 text-base font-bold leading-snug text-white transition active:scale-95"
      >
        <span className="block">🎉 準備クリア！</span>
        <span className="block">家族に「準備できたよ」と送る</span>
      </button>
      <p aria-live="polite" className="mt-1 min-h-6 text-center text-base text-green-900">
        {result === "sent" && "✓ 送りました"}
        {result === "copied" && "✓ コピーしました。LINE などに貼り付けて送ってください"}
      </p>
      <p className="text-center text-base text-stone-500">
        送らなくても、家族が次にアプリを開いたときに知らせます。
      </p>
    </div>
  );
}
