"use client";

import { useState } from "react";
import { DeviceNameEditor } from "@/components/DeviceNameEditor";
import { currentAuthor, displayName, isNewMemo, markMemoSeen, useDevice } from "@/lib/device";
import { MAX_MEMO_LENGTH, setMemo } from "@/lib/places";
import { updateData, useFamilyCode } from "@/lib/store";
import type { Place } from "@/lib/types";

/** ふだんの画面のメモ。相手が書いた・変えたメモは「新しいメモ」として目立たせる */
export function MemoCard({ place }: { place: Place }) {
  const device = useDevice();
  const inFamily = !!useFamilyCode();
  const memo = place.memo;
  if (!memo) return null;

  const isNew = isNewMemo(place.id, memo, device, inFamily);
  // 家族で使っているときだけ、だれが書いたかを出す（ひとりのときは自分用のメモ）
  const title = inFamily ? `${displayName(memo.by.name)}からのメモ` : "メモ";

  return (
    <section
      aria-label={isNew ? "新しいメモ" : title}
      className={`mt-3 rounded-2xl px-4 py-3 ${
        isNew ? "border-4 border-amber-500 bg-amber-50" : "border-2 border-stone-200 bg-white"
      }`}
    >
      {isNew && <p className="text-lg font-bold text-amber-900">📝 新しいメモがあります</p>}
      <p className={`text-base font-bold ${isNew ? "mt-1 text-amber-900" : "text-stone-600"}`}>
        {isNew ? title : `📝 ${title}`}
      </p>
      <p className="mt-1 whitespace-pre-wrap break-words text-lg leading-relaxed">{memo.text}</p>
      {isNew && (
        <button
          type="button"
          onClick={() => markMemoSeen(place.id, memo)}
          className="mt-3 min-h-12 w-full rounded-full bg-amber-600 text-base font-bold text-white transition active:scale-95"
        >
          ✓ わかった
        </button>
      )}
    </section>
  );
}

/** 編集モードのメモの欄 */
export function MemoEditor({ place }: { place: Place }) {
  const device = useDevice();
  const inFamily = !!useFamilyCode();
  // 入力中のメモ。まだ何も打っていないときは、保存してあるメモを出す
  const [draft, setDraft] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const current = place.memo?.text ?? "";
  const value = draft ?? current;
  const changed = value.trim() !== current;

  const save = () => {
    updateData((d) => setMemo(d, place.id, value, currentAuthor()));
    setDraft(null);
    setSaved(true);
  };

  return (
    <div className="mt-4">
      <label htmlFor="place-memo" className="text-base font-bold">
        📝 メモ
      </label>
      <p className="text-base leading-relaxed text-stone-500">
        {inFamily
          ? "家族へのメモです（例：おむつは洗面所の棚にあるよ）。書いたり変えたりすると、家族のスマホで目立ちます。"
          : "自分用のメモです（例：おむつは洗面所の棚）。持ち物リストの上に出ます。"}
      </p>

      {/* 家族で使っていて、まだ名前がないときは、メモに付ける名前を先に聞く（付けなくても書ける） */}
      {inFamily && device && !device.name && (
        <div className="mt-2 rounded-xl border-2 border-orange-200 bg-orange-50 p-3">
          <p className="mb-2 text-base leading-relaxed">
            メモには「〇〇からのメモ」と出ます。このスマホの名前を付けてください（付けないと「{displayName("")}」と出ます）。
          </p>
          <DeviceNameEditor />
        </div>
      )}

      <textarea
        id="place-memo"
        value={value}
        maxLength={MAX_MEMO_LENGTH}
        rows={3}
        placeholder="例：おむつは洗面所の棚にあるよ"
        onChange={(e) => {
          setDraft(e.target.value);
          setSaved(false);
        }}
        className="mt-2 w-full rounded-xl border-2 border-stone-300 bg-white px-3 py-2 text-base leading-relaxed focus:border-orange-400 focus:outline-none"
      />
      <div className="mt-1 flex items-center gap-3">
        <p aria-live="polite" className="flex-1 text-base text-green-800">
          {saved && (current ? "✓ 保存しました" : "✓ メモを消しました")}
        </p>
        <button
          type="button"
          onClick={save}
          disabled={!changed}
          className="min-h-12 shrink-0 rounded-full bg-orange-500 px-5 text-base font-bold text-white transition active:scale-95 disabled:bg-stone-300"
        >
          {value.trim() || !current ? "メモを保存" : "メモを消す"}
        </button>
      </div>
    </div>
  );
}
