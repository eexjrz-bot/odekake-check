"use client";

import { useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { ClearCelebration } from "@/components/ClearCelebration";
import { ItemEditor } from "@/components/ItemEditor";
import { Loading } from "@/components/Loading";
import { MemoCard, MemoEditor } from "@/components/Memo";
import { ShareReadyButton } from "@/components/ShareReadyButton";
import { BagEditor, DeletePlaceButton, PlaceNameEditor } from "@/components/PlaceSettings";
import {
  amountText,
  hasMultipliedItem,
  MAX_NIGHTS,
  MIN_NIGHTS,
  nightsOf,
  progress,
  resetChecks,
  setLastClear,
  setNights,
  toggleItem,
  tripText,
} from "@/lib/places";
import { currentAuthor } from "@/lib/device";
import { updateData, useAppData } from "@/lib/store";
import type { Item, Place } from "@/lib/types";

export function PlaceView() {
  const { id } = useParams<{ id: string }>();
  // ?edit=1 のときは編集モードで開く（行き先を作った直後など）
  const startEditing = useSearchParams().get("edit") === "1";
  // 行き先が変わったら、編集モードかどうかも最初から決め直す
  return <PlaceScreen key={`${id}:${startEditing}`} id={id} startEditing={startEditing} />;
}

function PlaceScreen({ id, startEditing }: { id: string; startEditing: boolean }) {
  const [editing, setEditing] = useState(startEditing);
  const data = useAppData();

  if (!data) return <Loading />;

  const place = data.places.find((p) => p.id === id);
  if (!place) {
    return (
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <BackLink />
        <p className="mt-6 rounded-2xl bg-white p-4">
          この行き先は見つかりませんでした。削除されたかもしれません。
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pb-10 pt-4">
      <div className="flex items-center justify-between">
        <BackLink />
        <button
          type="button"
          onClick={() => setEditing((e) => !e)}
          className={`min-h-11 rounded-full px-4 text-base font-bold transition active:scale-95 ${
            editing ? "bg-orange-500 text-white" : "border-2 border-stone-300 bg-white"
          }`}
        >
          {editing ? "✓ 編集を終える" : "✏️ 編集"}
        </button>
      </div>

      <h1 className="mt-2 flex items-center gap-2 text-2xl font-bold">
        <span aria-hidden>{place.icon}</span>
        {place.name}
      </h1>

      {editing ? (
        <>
          <PlaceNameEditor place={place} />
          <BagEditor place={place} />
          <MemoEditor place={place} />
          <h2 className="mt-6 text-base font-bold">持ち物</h2>
          <ItemEditor place={place} />
          <DeletePlaceButton place={place} />
        </>
      ) : (
        <>
          {place.bag && (
            <p className="mt-3 rounded-2xl border-2 border-sky-200 bg-sky-50 px-4 py-3 text-lg font-bold text-sky-950">
              <span aria-hidden>🎒 </span>
              <span className="sr-only">入れるバッグ：</span>
              {place.bag}
            </p>
          )}
          {/* 何泊か（1日あたり・1泊あたりの持ち物があるときだけ。気づきやすいように、バッグのすぐ下に出す） */}
          {hasMultipliedItem(place) && <NightsStepper placeId={place.id} nights={nightsOf(place)} />}
          <MemoCard place={place} />
          <CheckList place={place} />
        </>
      )}
    </main>
  );
}

/** チェックする画面（進み具合・持ち物・リセット） */
function CheckList({ place }: { place: Place }) {
  const { done, total } = progress(place);
  const nights = nightsOf(place);
  const allDone = total > 0 && done === total;
  // クリア画面（出していないときは null）
  const [celebration, setCelebration] = useState<{ total: number } | null>(null);

  const toggle = (item: Item) => {
    // 自分のタップで全部そろったときだけクリアにする（開いたときにそろっていた・相手のチェックでそろったときは出さない）
    // クリアしたときは、持ち物の数をここに入れる（0 のままならクリアしていない）
    const result = { clearedTotal: 0 };
    updateData((d) => {
      const next = toggleItem(d, place.id, item.id);
      const before = d.places.find((p) => p.id === place.id);
      const after = next.places.find((p) => p.id === place.id);
      if (!before || !after || isAllDone(before) || !isAllDone(after)) return next;
      result.clearedTotal = after.items.length;
      return setLastClear(next, place.id, currentAuthor());
    });
    if (result.clearedTotal > 0) {
      setCelebration({ total: result.clearedTotal });
    }
  };

  if (total === 0) {
    return (
      <p className="mt-6 rounded-2xl bg-white p-4 leading-relaxed">
        持ち物がまだありません。「✏️ 編集」から追加してください。
      </p>
    );
  }

  return (
    <>
      {/* 進み具合 */}
      <div className="mt-4" aria-live="polite">
        {allDone ? (
          <>
            <div className="animate-[pop_0.4s_ease-out] rounded-2xl bg-green-100 p-4 text-center text-green-900">
              <p className="text-3xl font-bold">🎉 準備OK！</p>
              <p className="mt-1 text-base">全部そろいました。いってらっしゃい！</p>
            </div>
            {/* クリア画面を閉じてから出す */}
            {!celebration && <ShareReadyButton place={place} />}
          </>
        ) : (
          <>
            <p className="text-lg font-bold">
              {total}個中 <span className="text-2xl text-orange-600">{done}</span>個 そろった
            </p>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full rounded-full bg-orange-400 transition-all"
                style={{ width: `${(done / total) * 100}%` }}
              />
            </div>
          </>
        )}
      </div>

      {/* 持ち物リスト */}
      <ul className="mt-5 space-y-2">
        {place.items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={item.checked}
              onClick={() => toggle(item)}
              className={`flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left text-lg transition active:scale-[0.98] ${
                item.checked
                  ? "border-green-200 bg-green-50 text-stone-500"
                  : "border-stone-200 bg-white"
              }`}
            >
              <span
                aria-hidden
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 text-lg font-bold ${
                  item.checked
                    ? "border-green-600 bg-green-600 text-white"
                    : "border-stone-400 bg-white text-transparent"
                }`}
              >
                ✓
              </span>
              <span className={`flex-1 ${item.checked ? "line-through" : ""}`}>{item.name}</span>
              <Amount text={amountText(item, nights)} />
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => updateData((d) => resetChecks(d, place.id))}
        disabled={done === 0}
        className="mt-8 min-h-12 w-full rounded-full border-2 border-stone-300 bg-white text-base font-bold text-stone-700 transition active:scale-95 disabled:border-stone-200 disabled:text-stone-400"
      >
        ↺ 次のお出かけ用にリセット
      </button>

      {celebration && (
        <ClearCelebration
          placeName={place.name}
          total={celebration.total}
          onClose={() => setCelebration(null)}
        />
      )}
    </>
  );
}

/** 持ち物が1つ以上あって、全部そろっているか */
function isAllDone(place: Place): boolean {
  const { done, total } = progress(place);
  return total > 0 && done === total;
}

/** 持っていく数（例：「24枚」と、その下に「8枚 × 3日」） */
function Amount({ text }: { text: ReturnType<typeof amountText> }) {
  if (!text) return null;
  return (
    <span className="shrink-0 text-right leading-tight">
      <span className="block font-bold">{text.total}</span>
      {text.detail && <span className="block text-base text-stone-500">（{text.detail}）</span>}
    </span>
  );
}

/** 「🌙 何泊？ [−] 2泊3日 [＋]」。0泊は「日帰り」 */
function NightsStepper({ placeId, nights }: { placeId: string; nights: number }) {
  const change = (next: number) => updateData((d) => setNights(d, placeId, next));
  const buttonClass =
    "flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-orange-400 bg-white text-3xl font-bold text-orange-700 transition active:scale-95 disabled:border-stone-200 disabled:text-stone-300";

  return (
    <section
      aria-label="何泊するか"
      className="mt-3 rounded-2xl border-2 border-orange-300 bg-orange-50 px-4 py-3"
    >
      <p className="text-lg font-bold">
        <span aria-hidden>🌙 </span>何泊？
      </p>
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={() => change(nights - 1)}
          disabled={nights <= MIN_NIGHTS}
          aria-label="1泊へらす"
          className={buttonClass}
        >
          −
        </button>
        <p className="flex-1 text-center text-2xl font-black" aria-live="polite">
          {tripText(nights)}
        </p>
        <button
          type="button"
          onClick={() => change(nights + 1)}
          disabled={nights >= MAX_NIGHTS}
          aria-label="1泊ふやす"
          className={buttonClass}
        >
          ＋
        </button>
      </div>
      <p className="mt-1 text-base text-stone-600">おむつなどの数が、泊数に合わせて変わります。</p>
    </section>
  );
}
