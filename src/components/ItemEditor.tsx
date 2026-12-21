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
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  addItem,
  amountPer,
  type AmountPer,
  removeItems,
  renameItem,
  reorderItem,
  setItemAmount,
  UNIT_CHOICES,
  unitAmountText,
} from "@/lib/places";
import { updateData } from "@/lib/store";
import type { Item, Place } from "@/lib/types";

/** ドラッグを終えてから、このミリ秒のあいだはチェックボックスのタップを無視する */
const IGNORE_TAP_AFTER_DRAG_MS = 300;

/** 持ち物の名前を、ドラッグ中の id から探す */
function nameOf(place: Place, id: UniqueIdentifier | undefined) {
  return place.items.find((i) => i.id === id)?.name ?? "";
}

/** 画面読み上げ向けの、キーボードでの動かし方の説明 */
const screenReaderInstructions = {
  draggable:
    "スペースキーかエンターキーで持ち上げます。持ち上げたら、上下の矢印キーで動かし、もう一度スペースキーかエンターキーで置きます。エスケープキーで取り消せます。",
};

/** 持ち物の追加・名前の変更・並び替え（ドラッグ）・まとめて削除 */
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

  // 画面読み上げ向けの、動かしているあいだの案内（dnd-kit の初期設定は英語なので日本語にする）
  const position = (id: UniqueIdentifier | undefined) =>
    place.items.findIndex((i) => i.id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `「${nameOf(place, active.id)}」を持ち上げました。`,
    onDragOver: ({ active, over }) =>
      over ? `「${nameOf(place, active.id)}」を${position(over.id)}番目に動かしています。` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `「${nameOf(place, active.id)}」を${position(over.id)}番目に置きました。`
        : `「${nameOf(place, active.id)}」を置きました。`,
    onDragCancel: ({ active }) => `「${nameOf(place, active.id)}」を動かすのをやめました。`,
  };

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
        「数」を押すと、持っていく数を決められます。
        <br />
        並びは「≡」をつまんで（スマホは長押しして）動かせます。
      </p>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{ announcements, screenReaderInstructions }}
      >
        <SortableContext items={place.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {place.items.map((item) => (
              <ItemRow
                key={item.id}
                placeId={place.id}
                item={item}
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
  isSelected,
  onToggleSelect,
}: {
  placeId: string;
  item: Item;
  isSelected: boolean;
  onToggleSelect: () => void;
}) {
  const [name, setName] = useState(item.name);
  const [amountOpen, setAmountOpen] = useState(false);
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
      className={`relative rounded-xl border-2 p-1 ${
        isDragging
          ? "z-10 border-orange-400 bg-orange-50 shadow-lg"
          : isSelected
            ? "border-red-300 bg-red-50"
            : "border-stone-200 bg-white"
      }`}
    >
      <div className="flex items-center gap-1">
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
        {/* 数の設定を開くボタン（設定済みなら、その数を見せる） */}
        <button
          type="button"
          onClick={() => setAmountOpen((o) => !o)}
          aria-expanded={amountOpen}
          aria-controls={`amount-${item.id}`}
          aria-label={`「${item.name}」の数${unitAmountText(item) ? `（いまは${amountSummary(item)}）` : ""}`}
          className={`min-h-11 min-w-11 shrink-0 rounded-lg border-2 px-2 text-base font-bold ${
            amountOpen
              ? "border-orange-500 bg-orange-500 text-white"
              : unitAmountText(item)
                ? "border-orange-300 bg-orange-50 text-orange-800"
                : "border-stone-300 bg-white text-stone-600"
          }`}
        >
          {unitAmountText(item) ? `${unitAmountText(item)}${PER_SUFFIX[amountPer(item)]}` : "数"}
        </button>
        {/* 持ち手（ここをつまむ・長押しすると動かせる） */}
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`「${item.name}」をつまんで動かす`}
          className="flex h-11 w-11 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-lg text-2xl text-stone-500 focus-visible:outline-3 focus-visible:outline-orange-500 active:cursor-grabbing active:bg-orange-100"
        >
          ≡
        </button>
      </div>
      {amountOpen && (
        <AmountEditor placeId={placeId} item={item} onClose={() => setAmountOpen(false)} />
      )}
    </li>
  );
}

/** 「数」ボタンに出す、かけ方のしるし（例：8枚/日、1枚/泊） */
const PER_SUFFIX: Record<AmountPer, string> = { none: "", day: "/日", night: "/泊" };

/** 数のかけ方の選び肢 */
const PER_CHOICES: { value: AmountPer; label: string; note: string }[] = [
  { value: "none", label: "かけ算しない", note: "何泊でも同じ数（例：母子手帳 1冊）" },
  { value: "day", label: "1日あたり", note: "泊数＋1日分をかける（例：おむつ 8枚 × 3日）" },
  { value: "night", label: "1泊あたり", note: "泊数分をかける（例：パジャマ 1枚 × 2泊）" },
];

/** 「8枚（1日あたり）」のような、読み上げ用の説明 */
function amountSummary(item: Item) {
  const per = PER_CHOICES.find((c) => c.value === amountPer(item));
  return `${unitAmountText(item)}${per && per.value !== "none" ? `（${per.label}）` : ""}`;
}

/** 数・単位・数のかけ方（1日あたり・1泊あたり）の入力欄 */
function AmountEditor({
  placeId,
  item,
  onClose,
}: {
  placeId: string;
  item: Item;
  onClose: () => void;
}) {
  const [count, setCount] = useState(item.count ? String(item.count) : "");
  const [unit, setUnit] = useState(item.unit ?? "");

  const save = (next: { count?: string; unit?: string; per?: AmountPer }) => {
    // 全角の数字も受け付ける
    const rawCount = (next.count ?? count).replace(/[０-９]/g, (c) =>
      String.fromCharCode(c.charCodeAt(0) - 0xfee0),
    ).trim();
    const parsed = Number(rawCount);
    const valid = rawCount === "" || (Number.isInteger(parsed) && parsed > 0 && parsed <= 999);
    if (!valid) {
      // おかしな数は元に戻す
      setCount(item.count ? String(item.count) : "");
      return;
    }
    const trimmedUnit = (next.unit ?? unit).trim();
    setCount(rawCount);
    setUnit(trimmedUnit);
    updateData((d) =>
      setItemAmount(d, placeId, item.id, {
        count: rawCount === "" ? undefined : parsed,
        unit: trimmedUnit || undefined,
        per: next.per ?? amountPer(item),
      }),
    );
  };

  const clear = () => {
    setCount("");
    setUnit("");
    updateData((d) =>
      setItemAmount(d, placeId, item.id, { count: undefined, unit: undefined, per: "none" }),
    );
  };

  const countId = `count-${item.id}`;
  const unitId = `unit-${item.id}`;

  return (
    <div id={`amount-${item.id}`} className="mx-1 mb-1 mt-2 space-y-3 rounded-lg bg-orange-50 p-3">
      <div className="flex items-end gap-3">
        <div className="w-24">
          <label htmlFor={countId} className="text-base font-bold">
            数
          </label>
          <input
            id={countId}
            value={count}
            inputMode="numeric"
            placeholder="例：8"
            onChange={(e) => setCount(e.target.value)}
            onBlur={() => save({})}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className="mt-1 min-h-11 w-full rounded-lg border-2 border-stone-300 bg-white px-2 text-base focus:border-orange-400 focus:outline-none"
          />
        </div>
        <div className="min-w-0 flex-1">
          <label htmlFor={unitId} className="text-base font-bold">
            単位
          </label>
          <input
            id={unitId}
            value={unit}
            placeholder="例：枚"
            onChange={(e) => setUnit(e.target.value)}
            onBlur={() => save({})}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className="mt-1 min-h-11 w-full rounded-lg border-2 border-stone-300 bg-white px-2 text-base focus:border-orange-400 focus:outline-none"
          />
        </div>
      </div>

      {/* 単位の候補（押すと単位に入る） */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="単位の候補">
        {UNIT_CHOICES.map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => save({ unit: u })}
            aria-pressed={unit === u}
            className={`min-h-11 min-w-11 rounded-full border-2 px-3 text-base ${
              unit === u
                ? "border-orange-500 bg-orange-500 font-bold text-white"
                : "border-stone-300 bg-white"
            }`}
          >
            {u}
          </button>
        ))}
      </div>

      <fieldset>
        <legend className="text-base font-bold">何泊かに合わせて、かけ算する？</legend>
        <div className="mt-1 space-y-1">
          {PER_CHOICES.map((c) => (
            <label key={c.value} className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
              <input
                type="radio"
                name={`per-${item.id}`}
                checked={amountPer(item) === c.value}
                onChange={() => save({ per: c.value })}
                className="h-6 w-6 shrink-0 accent-orange-500"
              />
              <span>
                <span className="font-bold">{c.label}</span>
                <span className="block text-stone-500">{c.note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={clear}
          disabled={!item.count && !item.unit && amountPer(item) === "none"}
          className="min-h-11 flex-1 rounded-full border-2 border-stone-300 bg-white text-base font-bold text-stone-700 disabled:border-stone-200 disabled:text-stone-400"
        >
          数を消す
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 flex-1 rounded-full bg-orange-500 text-base font-bold text-white"
        >
          閉じる
        </button>
      </div>
    </div>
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
