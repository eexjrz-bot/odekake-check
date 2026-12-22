"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClearNotices } from "@/components/ClearNotices";
import { Loading } from "@/components/Loading";
import { ShoppingList } from "@/components/ShoppingList";
import { progress } from "@/lib/places";
import { isNewMemo, useDevice } from "@/lib/device";
import { useAppData, useFamilyCode } from "@/lib/store";

export default function Home() {
  const data = useAppData();
  const familyCode = useFamilyCode();
  const device = useDevice();
  const router = useRouter();

  // はじめての人は、行き先選びへ
  useEffect(() => {
    if (data && !data.setupDone) router.replace("/welcome");
  }, [data, router]);

  if (!data || !data.setupDone) return <Loading />;

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
      <h1 className="text-2xl font-bold">どこへお出かけ？</h1>
      <ClearNotices places={data.places} />
      <ShoppingList items={data.shopping ?? []} />

      {data.places.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-white p-4 leading-relaxed">
          行き先がありません。下のボタンから追加してください。
        </p>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-3">
          {data.places.map((place) => {
            const { done, total } = progress(place);
            const allDone = total > 0 && done === total;
            const newMemo = isNewMemo(place.id, place.memo, device, !!familyCode);
            return (
              <li key={place.id}>
                <Link
                  href={`/places/${place.id}`}
                  className="flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-stone-200 bg-white p-3 text-center shadow-sm transition active:scale-95"
                >
                  <span className="text-4xl" aria-hidden>
                    {place.icon}
                  </span>
                  <span className="text-lg font-bold">{place.name}</span>
                  <span className="text-base text-stone-500">
                    {allDone ? "✓ 準備OK" : `${done}/${total} そろった`}
                  </span>
                  {newMemo && (
                    <span className="rounded-full bg-amber-100 px-2 text-base font-bold text-amber-900">
                      📝 新しいメモ
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Link
        href="/places/new"
        className="mt-6 flex min-h-14 w-full items-center justify-center rounded-full border-2 border-dashed border-orange-400 bg-white text-lg font-bold text-orange-700 transition active:scale-95"
      >
        ＋ 行き先を追加
      </Link>

      <Link
        href="/family"
        className="mt-8 flex min-h-12 w-full items-center justify-center rounded-full text-base font-bold text-stone-600 transition active:bg-orange-100"
      >
        {familyCode ? "👨‍👩‍👧 家族で使っています（招待する）" : "👨‍👩‍👧 家族で使う"}
      </Link>
    </main>
  );
}
