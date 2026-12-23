"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deletePlace, MAX_BAG_LENGTH, renamePlace, setBag } from "@/lib/places";
import { updateData } from "@/lib/store";
import type { Place } from "@/lib/types";

/** 行き先の名前の変更 */
export function PlaceNameEditor({ place }: { place: Place }) {
  const [name, setName] = useState(place.name);

  // 入力が終わったら保存。空にしたときは元の名前に戻す
  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(place.name);
      return;
    }
    if (trimmed !== place.name) {
      updateData((d) => renamePlace(d, place.id, trimmed));
    }
    setName(trimmed);
  };

  return (
    <div className="mt-4">
      <label htmlFor="place-name" className="text-base font-bold">
        行き先の名前
      </label>
      <input
        id="place-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="mt-1 min-h-12 w-full rounded-xl border-2 border-stone-300 bg-white px-3 text-base focus:border-orange-400 focus:outline-none"
      />
    </div>
  );
}

/** 入れるバッグ（空にすると表示しない） */
export function BagEditor({ place }: { place: Place }) {
  const [bag, setBagText] = useState(place.bag ?? "");

  // 入力が終わったら保存
  const save = () => {
    const trimmed = bag.trim();
    if (trimmed !== (place.bag ?? "")) {
      updateData((d) => setBag(d, place.id, trimmed));
    }
    setBagText(trimmed);
  };

  return (
    <div className="mt-4">
      <label htmlFor="place-bag" className="text-base font-bold">
        🎒 入れるバッグ
      </label>
      <p className="text-base leading-relaxed text-stone-500">
        持ち物リストの一番上に出ます。空にすると出ません。
      </p>
      <input
        id="place-bag"
        value={bag}
        maxLength={MAX_BAG_LENGTH}
        placeholder="例：青いリュック"
        onChange={(e) => setBagText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="mt-1 min-h-12 w-full rounded-xl border-2 border-stone-300 bg-white px-3 text-base focus:border-orange-400 focus:outline-none"
      />
    </div>
  );
}

/**
 * ふだんの画面の、持ち物の上に出すバッグ。どの行き先でも同じように出す。
 * 決めていないときは「決める」ボタン、決めてあるときはバッグと「変える」ボタン。
 * どちらも押すとその場で入力欄になり、編集モードに行かなくても登録できる
 */
export function BagCard({ place }: { place: Place }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  // 保存した直後だけ true（バッグを少しはずませて、保存できたことを見せる）
  const [saved, setSaved] = useState(false);

  const open = () => {
    setDraft(place.bag ?? "");
    setEditing(true);
  };
  const save = () => {
    if (draft.trim() !== (place.bag ?? "")) {
      updateData((d) => setBag(d, place.id, draft));
      setSaved(true);
    }
    setEditing(false);
  };

  if (editing) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="mt-3 rounded-2xl border-2 border-sky-300 bg-sky-50 px-4 py-3"
      >
        <label htmlFor="bag-card-input" className="text-base font-bold text-sky-950">
          🎒 入れるバッグ
        </label>
        <input
          id="bag-card-input"
          autoFocus
          value={draft}
          maxLength={MAX_BAG_LENGTH}
          placeholder="例：青いリュック"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
          className="mt-1 min-h-12 w-full rounded-xl border-2 border-stone-300 bg-white px-3 text-base focus:border-orange-400 focus:outline-none"
        />
        {place.bag && (
          <p className="mt-1 text-base text-stone-600">空にして保存すると、バッグは出なくなります。</p>
        )}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="min-h-11 flex-1 rounded-full border-2 border-stone-300 bg-white text-base font-bold text-stone-700 transition active:scale-95"
          >
            やめる
          </button>
          <button
            type="submit"
            className="min-h-11 flex-1 rounded-full bg-orange-500 text-base font-bold text-white transition active:scale-95"
          >
            保存する
          </button>
        </div>
      </form>
    );
  }

  if (!place.bag) {
    return (
      <button
        type="button"
        onClick={open}
        className="mt-3 flex min-h-12 w-full items-center gap-2 rounded-2xl border-2 border-dashed border-sky-300 bg-white px-4 text-left text-base font-bold text-sky-900 transition active:scale-[0.98]"
      >
        <span aria-hidden>🎒</span>
        ＋ 入れるバッグを決める
      </button>
    );
  }

  return (
    <div
      className={`mt-3 flex items-center gap-2 rounded-2xl border-2 border-sky-200 bg-sky-50 py-2 pl-4 pr-2 ${
        saved ? "animate-[pop_0.4s_ease-out]" : ""
      }`}
    >
      <p className="min-w-0 flex-1 break-words text-lg font-bold text-sky-950">
        <span aria-hidden>🎒 </span>
        <span className="sr-only">入れるバッグ：</span>
        {place.bag}
      </p>
      <button
        type="button"
        onClick={open}
        aria-label="入れるバッグを変える"
        className="min-h-11 shrink-0 rounded-full border-2 border-sky-300 bg-white px-4 text-base font-bold text-sky-900 transition active:scale-95"
      >
        変える
      </button>
    </div>
  );
}

/** 行き先の削除（確認つき） */
export function DeletePlaceButton({ place }: { place: Place }) {
  const router = useRouter();

  const remove = () => {
    if (!window.confirm(`「${place.name}」を削除しますか？\n持ち物リストも消えます。`)) return;
    router.replace("/");
    updateData((d) => deletePlace(d, place.id));
  };

  return (
    <button
      type="button"
      onClick={remove}
      className="mt-10 min-h-12 w-full rounded-full border-2 border-red-300 bg-white text-base font-bold text-red-700 transition active:scale-95"
    >
      🗑 この行き先を削除
    </button>
  );
}
