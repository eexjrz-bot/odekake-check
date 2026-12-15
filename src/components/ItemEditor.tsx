"use client";

import { useRef, useState } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { addItem, moveItem, removeItems, renameItem, reorderItem } from "@/lib/places";
import { updateData } from "@/lib/store";
import type { Item, Place } from "@/lib/types";

const iconButton =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-stone-200 bg-white text-lg active:bg-orange-100 disabled:opacity-30";

/** ドラッグを終えてから、このミリ秒のあいだはチェックボックスのタップを無視する */
const IGNORE_TAP_AFTER_DRAG_MS = 300;

/** 持ち物の追加・名前の変更・並び替え（ドラッグ／↑↓）・まとめて削除 */
export function ItemEditor({ place }: { place: Place }) {
  const [selected, setSelected] = useState<string[]>([]);
  // ドラッグを終えた直後かどうか（このあいだはチェックボックスのタップを無視する）
  const justDragged = useRef(false);

  // sensors（ドラッグの始め方）：マウスは少し動かしたら、スマホは長押ししてから、キーボードでも動かせる
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    justDragged.current = true;
    setTimeout(() => {
      justDragged.current = false;
    }, IGNORE_TAP_AFTER_DRAG_MS);
    if (over && active.id !== over.id) {
      updateData((d) => reorderItem(d, place.id, String(active.id), String(over.id)));
    }
  };

  const toggleSelect = (itemId: string) => {
    // ドラッグの直後に指が離れたときのタップで、うっかりチェックが変わらないようにする
    if (justDragged.current) return;
    setSelected((s) => (s.includes(itemId) ? s.filter((id) => id !== itemId) : [...s, itemId]));
  };

  // 名前を変えたり削除したりして、もうない持ち物は選択から外して数える
  const selectedItems = place.items.filter((i) => selected.includes(i.id));

  const removeSelected = () => {
    const list = selectedItems.map((i) => `・${i.name}`).join("\n");
    if (!window.confirm(`${selectedItems.length}個の持ち物を削除しますか？\n\n${list}`)) return;
    updateData((d) => removeItems(d, place.id, selectedItems.map((i) => i.id)));
    setSelected([]);
  };

  return (
    <div className="mt-1">
      <p className="mb-3 text-base leading-relaxed text-stone-500">
        名前をタップすると書きかえられます。
        <br />
        並びは「≡」をつまんで（スマホは長押しして）動かすか、↑↓で変えられます。
      </p>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={place.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {place.items.map((item, index) => (
              <ItemRow
                key={item.id}
                placeId={place.id}
                item={item}
                isFirst={index === 0}
                isLast={index === place.items.length - 1}
                isSelected={selected.includes(item.id)}
                onToggleSelect={() => toggleSelect(item.id)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      {place.items.length > 0 && (
        <button
          type="button"
          onClick={removeSelected}
          disabled={selectedItems.length === 0}
          className="mt-3 min-h-12 w-full rounded-full border-2 border-red-300 bg-white text-base font-bold text-red-700 transition active:scale-95 disabled:border-stone-200 disabled:text-stone-400"
        >
          {selectedItems.length === 0
            ? "削除する物の □ にチェックを入れてください"
            : `🗑 選んだ物を削除（${selectedItems.length}個）`}
        </button>
      )}

      <AddItemForm placeId={place.id} />
    </div>
  );
}

function ItemRow({
  placeId,
  item,
  isFirst,
  isLast,
  isSelected,
  onToggleSelect,
}: {
  placeId: string;
  item: Item;
  isFirst: boolean;
  isLast: boolean;
  isSelected: boolean;
  onToggleSelect: () => void;
}) {
  const [name, setName] = useState(item.name);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });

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

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative flex items-center gap-1 rounded-xl border-2 p-1 ${
        isDragging
          ? "z-10 border-orange-400 bg-orange-50 shadow-lg"
          : isSelected
            ? "border-red-300 bg-red-50"
            : "border-stone-200 bg-white"
      }`}
    >
      {/* 削除用のチェックボックス */}
      <button
        type="button"
        role="checkbox"
        aria-checked={isSelected}
        aria-label={`「${item.name}」を削除用に選ぶ`}
        onClick={onToggleSelect}
        className="flex h-11 w-11 shrink-0 items-center justify-center"
      >
        <span
          aria-hidden
          className={`flex h-7 w-7 items-center justify-center rounded-md border-2 text-base font-bold ${
            isSelected ? "border-red-600 bg-red-600 text-white" : "border-stone-400 bg-white text-transparent"
          }`}
        >
          ✓
        </span>
      </button>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        aria-label={`持ち物の名前（${item.name}）`}
        className="min-h-11 min-w-0 flex-1 rounded-lg px-1.5 text-base focus:bg-orange-50 focus:outline-2 focus:outline-orange-300"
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
      {/* 持ち手（ここをつまむ・長押しすると動かせる） */}
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`「${item.name}」をつまんで動かす`}
        className="flex h-11 w-11 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-lg text-2xl text-stone-500 active:cursor-grabbing active:bg-orange-100"
      >
        ≡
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
