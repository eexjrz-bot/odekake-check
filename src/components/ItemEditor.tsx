"use client";

import { useState } from "react";
import { addItem, moveItem, removeItem, renameItem } from "@/lib/places";
import { updateData } from "@/lib/store";
import type { Item, Place } from "@/lib/types";

const iconButton =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-stone-200 bg-white text-lg active:bg-orange-100 disabled:opacity-30";

/** 持ち物の追加・名前の変更・並び替え・削除 */
export function ItemEditor({ place }: { place: Place }) {
  return (
    <div className="mt-4">
      <p className="mb-3 text-base text-stone-500">名前をタップすると変えられます。</p>
      <ul className="space-y-2">
        {place.items.map((item, index) => (
          <ItemRow
            key={item.id}
            placeId={place.id}
            item={item}
            isFirst={index === 0}
            isLast={index === place.items.length - 1}
          />
        ))}
      </ul>
      <AddItemForm placeId={place.id} />
    </div>
  );
}

function ItemRow({
  placeId,
  item,
  isFirst,
  isLast,
}: {
  placeId: string;
  item: Item;
  isFirst: boolean;
  isLast: boolean;
}) {
  const [name, setName] = useState(item.name);

  // 入力が終わったら保存。空にしたときは元の名前に戻す
  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(item.name);
      return;
    }
    if (trimmed !== item.name) {
      updateData((d) => renameItem(d, placeId, item.id, trimmed));
    }
    setName(trimmed);
  };

  const remove = () => {
    if (window.confirm(`「${item.name}」を削除しますか？`)) {
      updateData((d) => removeItem(d, placeId, item.id));
    }
  };

  return (
    <li className="flex items-center gap-1.5 rounded-xl border-2 border-stone-200 bg-white p-1.5">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        aria-label={`持ち物の名前（${item.name}）`}
        className="min-h-11 min-w-0 flex-1 rounded-lg px-2 text-base focus:bg-orange-50 focus:outline-2 focus:outline-orange-300"
      />
      <button
        type="button"
        onClick={() => updateData((d) => moveItem(d, placeId, item.id, -1))}
        disabled={isFirst}
        aria-label={`「${item.name}」を上へ`}
        className={iconButton}
      >
        ↑
      </button>
      <button
        type="button"
        onClick={() => updateData((d) => moveItem(d, placeId, item.id, 1))}
        disabled={isLast}
        aria-label={`「${item.name}」を下へ`}
        className={iconButton}
      >
        ↓
      </button>
      <button
        type="button"
        onClick={remove}
        aria-label={`「${item.name}」を削除`}
        className={`${iconButton} text-red-600`}
      >
        🗑
      </button>
    </li>
  );
}

function AddItemForm({ placeId }: { placeId: string }) {
  const [name, setName] = useState("");

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    updateData((d) => addItem(d, placeId, trimmed));
    setName("");
  };

  return (
    <form onSubmit={add} className="mt-4 flex gap-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="持ち物の名前（例：水着）"
        aria-label="追加する持ち物の名前"
        className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-stone-300 bg-white px-3 text-base focus:border-orange-400 focus:outline-none"
      />
      <button
        type="submit"
        disabled={!name.trim()}
        className="min-h-12 shrink-0 rounded-xl bg-orange-500 px-4 text-base font-bold text-white active:scale-95 disabled:bg-stone-300"
      >
        ＋ 追加
      </button>
    </form>
  );
}
