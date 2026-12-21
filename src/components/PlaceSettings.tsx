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
