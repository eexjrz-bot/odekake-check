"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { DeviceNameEditor } from "@/components/DeviceNameEditor";
import {
  currentAuthor,
  displayName,
  markShoppingSeen,
  newShoppingIds,
  useDevice,
} from "@/lib/device";
import {
  addShopping,
  hasShopping,
  MAX_SHOPPING,
  MAX_SHOPPING_NAME_LENGTH,
  removeShopping,
  restoreShopping,
} from "@/lib/places";
import { updateData, useFamilyCode } from "@/lib/store";
import type { ShoppingItem } from "@/lib/types";

/** 足した行を薄い緑にしておく時間（ミリ秒） */
const ADDED_HIGHLIGHT_MS = 3000;
/** 「買った」行を、元に戻せるように残しておく時間（ミリ秒） */
const BOUGHT_KEEP_MS = 5000;
/** 「買った」行が薄くなって消えるのにかける時間（ミリ秒。BOUGHT_KEEP_MS の最後のこの時間で薄くする） */
const BOUGHT_FADE_MS = 500;

/** 一覧の並び（足した順。データの並びと同じ） */
const byAdded = (a: ShoppingItem, b: ShoppingItem) =>
  a.addedAt.localeCompare(b.addedAt) || a.id.localeCompare(b.id);

/**
 * ホームの「🛒 買い足すもの」。家族全体で1つの一覧（家族で使っていないときは自分用）。
 * 0件のときは小さく「＋ 買い足すものを書く」だけを出す
 */
export function ShoppingList({ items }: { items: ShoppingItem[] }) {
  const device = useDevice();
  const inFamily = !!useFamilyCode();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  /** うまく足せなかったときの知らせ（入力欄のすぐ下に1つだけ出す） */
  const [error, setError] = useState("");
  /** さっき足した行の id（数秒だけ薄い緑にする） */
  const [addedId, setAddedId] = useState<string | null>(null);
  /**
   * 「買った」を押した行。データからはすぐ消し（ほかの画面へ移っても消えたままにするため）、
   * 画面にだけ少しのあいだ残して「元に戻す」を出す
   */
  const [bought, setBought] = useState<ShoppingItem[]>([]);
  /** 画面の読み上げ用の知らせ（目には見えない） */
  const [announce, setAnnounce] = useState("");

  const newIds = newShoppingIds(items, device, inFamily);
  const newKey = newIds.join(",");

  // 相手が足したものを、見たことにする（この画面を開いているあいだは NEW を出しつづける）
  useEffect(() => {
    if (newKey) markShoppingSeen(items, newKey.split(","));
  }, [items, newKey]);

  // 足した行の薄い緑は、数秒で元に戻す
  useEffect(() => {
    if (!addedId) return;
    const timer = setTimeout(() => setAddedId(null), ADDED_HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [addedId]);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const name = draft.trim();
    if (!name) return;
    if (hasShopping(items, name)) {
      setError(`「${name}」はもう入っています`);
      return;
    }
    if (items.length >= MAX_SHOPPING) {
      setError(`${MAX_SHOPPING}件までです。買ったものを消してください`);
      return;
    }
    // 足した行の id を受け取る（足した行は、一覧の一番うしろに入る）
    const result = { id: "" };
    updateData((d) => {
      const next = addShopping(d, name, currentAuthor());
      if (next !== d) result.id = next.shopping!.at(-1)!.id;
      return next;
    });
    setDraft("");
    setError("");
    if (result.id) {
      setAddedId(result.id);
      setAnnounce(`「${name}」を足しました`);
    }
  };

  const markBought = (item: ShoppingItem) => {
    updateData((d) => removeShopping(d, item.id));
    setBought((list) => [...list.filter((b) => b.id !== item.id), item]);
    setError("");
    setAnnounce(`「${item.name}」を消しました。元に戻すこともできます`);
  };

  const undo = (item: ShoppingItem) => {
    updateData((d) => restoreShopping(d, item));
    setBought((list) => list.filter((b) => b.id !== item.id));
    setAnnounce(`「${item.name}」を元に戻しました`);
    setError("");
  };

  const forget = (item: ShoppingItem) => {
    setBought((list) => list.filter((b) => b.id !== item.id));
  };

  // 画面に出す行：今の一覧と、「買った」を押したばかりの行（もとの位置に出す）
  const liveIds = new Set(items.map((s) => s.id));
  const rows = [
    ...items.map((item) => ({ item, isBought: false })),
    ...bought.filter((b) => !liveIds.has(b.id)).map((item) => ({ item, isBought: true })),
  ].sort((a, b) => byAdded(a.item, b.item));

  // 書く欄。家族で使っていて名前がないときは、「だれが足したか」に出す名前を先に聞く（付けなくても書ける）
  const form = (
    <div className="mt-3">
      {inFamily && device && !device.name && (
        <div className="mb-3 rounded-xl border-2 border-orange-200 bg-orange-50 p-3">
          <p className="mb-2 text-base leading-relaxed">
            家族の一覧に、だれが足したかが出ます。このスマホの名前を付けてください（付けないと「
            {displayName("")}」と出ます）。
          </p>
          <DeviceNameEditor />
        </div>
      )}
      <form onSubmit={add} className="flex gap-2">
        <label htmlFor="shopping-name" className="sr-only">
          買い足すもの
        </label>
        <input
          id="shopping-name"
          value={draft}
          maxLength={MAX_SHOPPING_NAME_LENGTH}
          placeholder="例：おしりふき"
          onChange={(e) => {
            setDraft(e.target.value);
            setError("");
          }}
          aria-invalid={!!error}
          aria-describedby={error ? "shopping-error" : undefined}
          className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-stone-300 bg-white px-3 text-base focus:border-orange-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="min-h-12 shrink-0 rounded-full bg-orange-500 px-5 text-base font-bold text-white transition active:scale-95 disabled:bg-stone-300"
        >
          足す
        </button>
      </form>
      {error && (
        <p id="shopping-error" role="alert" className="mt-1 text-base font-bold text-red-700">
          ⚠️ {error}
        </p>
      )}
    </div>
  );

  // 読み上げ用の知らせ（目には見えない。見た目は、行の色やボタンの変化で伝える）
  const liveRegion = (
    <p aria-live="polite" className="sr-only">
      {announce}
    </p>
  );

  if (rows.length === 0) {
    return (
      <section aria-label="買い足すもの" className="mt-4">
        {adding ? (
          <div className="rounded-2xl border-2 border-stone-200 bg-white p-4">
            <h2 className="text-lg font-bold">🛒 買い足すもの</h2>
            {form}
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex min-h-11 items-center rounded-full px-3 text-base font-bold text-stone-600 transition active:bg-orange-100"
            >
              🛒 ＋ 買い足すものを書く
            </button>
          </>
        )}
        {liveRegion}
      </section>
    );
  }

  return (
    <section aria-label="買い足すもの" className="mt-4 rounded-2xl border-2 border-stone-200 bg-white p-4">
      <h2 className="text-lg font-bold">
        🛒 買い足すもの{items.length > 0 && `（${items.length}件）`}
      </h2>
      <ul className="mt-2 space-y-2">
        {rows.map(({ item, isBought }) =>
          isBought ? (
            <BoughtRow
              key={item.id}
              item={item}
              onUndo={() => undo(item)}
              onExpire={() => forget(item)}
            />
          ) : (
            <ShoppingRow
              key={item.id}
              item={item}
              isNew={newIds.includes(item.id)}
              isAdded={item.id === addedId}
              // 家族で使っているときは、相手が足したものに名前を出す
              byOther={inFamily && !!device && item.by.deviceId !== device.id}
              onBought={() => markBought(item)}
            />
          ),
        )}
      </ul>
      {adding ? (
        form
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="mt-3 flex min-h-11 w-full items-center justify-center rounded-full border-2 border-dashed border-stone-300 text-base font-bold text-stone-600 transition active:bg-orange-100"
        >
          ＋ 書き足す
        </button>
      )}
      {liveRegion}
    </section>
  );
}

/** 一覧の1行のわく（名前のところと、右のボタン） */
function RowFrame({
  className,
  children,
  button,
}: {
  className: string;
  children: ReactNode;
  button: ReactNode;
}) {
  return (
    <li className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2 ${className}`}>
      <p className="min-w-0 flex-1 text-lg leading-snug">{children}</p>
      {button}
    </li>
  );
}

/** ふつうの行。相手が足したものは「NEW」、さっき足したものは数秒だけ薄い緑と「＋ 追加」 */
function ShoppingRow({
  item,
  isNew,
  isAdded,
  byOther,
  onBought,
}: {
  item: ShoppingItem;
  isNew: boolean;
  isAdded: boolean;
  byOther: boolean;
  onBought: () => void;
}) {
  const look = isNew
    ? "border-amber-500 bg-amber-50"
    : isAdded
      ? "border-green-300 bg-green-50"
      : "border-transparent bg-stone-50";
  return (
    <RowFrame
      // 「動きを減らす」設定の人には、色がじわっと変わる動きを出さない
      className={`motion-safe:transition-colors motion-safe:duration-700 ${look}`}
      button={
        <button
          type="button"
          onClick={onBought}
          aria-label={`${item.name}を買った`}
          className="min-h-11 shrink-0 rounded-full border-2 border-green-700 bg-white px-4 text-base font-bold text-green-800 transition active:scale-95"
        >
          ✓ 買った
        </button>
      }
    >
      {isNew && (
        <span className="mr-2 inline-block rounded-full bg-amber-600 px-2 align-middle text-sm font-bold text-white">
          NEW
        </span>
      )}
      {isAdded && (
        <span className="mr-2 inline-block rounded-full bg-green-700 px-2 align-middle text-sm font-bold text-white">
          ＋ 追加
        </span>
      )}
      <span className="break-words">{item.name}</span>
      {byOther && (
        <span className="block text-base text-stone-500">{displayName(item.by.name)}が足しました</span>
      )}
    </RowFrame>
  );
}

/**
 * 「買った」を押したばかりの行。グレーと取り消し線にして、右のボタンを「元に戻す」にする。
 * 少したつと薄くなって消える（「動きを減らす」設定の人には、薄くする動きを出さずに消す）
 */
function BoughtRow({
  item,
  onUndo,
  onExpire,
}: {
  item: ShoppingItem;
  onUndo: () => void;
  onExpire: () => void;
}) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const fade = setTimeout(() => setLeaving(true), BOUGHT_KEEP_MS - BOUGHT_FADE_MS);
    const done = setTimeout(onExpire, BOUGHT_KEEP_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(done);
    };
    // 行を出したときに1回だけ時間をはかる（onExpire は描くたびに新しくなるので入れない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <RowFrame
      className={`border-stone-200 bg-stone-100 text-stone-600 motion-safe:transition-opacity motion-safe:duration-500 ${
        leaving ? "motion-safe:opacity-0" : ""
      }`}
      button={
        <button
          type="button"
          onClick={onUndo}
          aria-label={`${item.name}を元に戻す`}
          className="min-h-11 shrink-0 rounded-full border-2 border-stone-500 bg-white px-4 text-base font-bold text-stone-700 transition active:scale-95"
        >
          ↩ 元に戻す
        </button>
      }
    >
      <span className="break-words line-through">{item.name}</span>
      <span className="block text-base">買った</span>
    </RowFrame>
  );
}
