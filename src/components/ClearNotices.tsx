"use client";

import { displayName, isNewClear, markClearSeen, useDevice } from "@/lib/device";
import { useFamilyCode } from "@/lib/store";
import { formatWhen } from "@/lib/when";
import type { Place } from "@/lib/types";

/** ホームに出す「🎉 パパが公園の準備をクリアしました」のお知らせ（家族のクリアで、まだ見ていないもの） */
export function ClearNotices({ places }: { places: Place[] }) {
  const device = useDevice();
  const inFamily = !!useFamilyCode();
  const news = places.filter((p) => isNewClear(p.id, p.lastClear, device, inFamily));
  if (news.length === 0) return null;

  return (
    <ul className="mt-4 space-y-2" aria-label="家族からのお知らせ">
      {news.map((p) => {
        const clear = p.lastClear!;
        return (
          <li
            key={p.id}
            className="flex items-center gap-3 rounded-2xl border-2 border-green-300 bg-green-50 p-3 text-green-950"
          >
            <p className="flex-1 text-base leading-snug">
              <span className="font-bold">
                🎉 {displayName(clear.by.name)}が{p.name}の準備をクリアしました
              </span>
              <span className="block text-stone-600">{formatWhen(clear.at)}</span>
            </p>
            <button
              type="button"
              onClick={() => markClearSeen(p.id, clear)}
              className="min-h-11 shrink-0 rounded-full border-2 border-green-700 bg-white px-4 text-base font-bold text-green-800 transition active:scale-95"
            >
              わかった
            </button>
          </li>
        );
      })}
    </ul>
  );
}
