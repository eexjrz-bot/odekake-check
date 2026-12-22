"use client";

import { useEffect, useState, type FormEvent } from "react";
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

/**
 * ホームの「🛒 買い足すもの」。家族全体で1つの一覧（家族で使っていないときは自分用）。
 * 0件のときは小さく「＋ 買い足すものを書く」だけを出す
 */
export function ShoppingList({ items }: { items: ShoppingItem[] }) {
  const device = useDevice();
  const inFamily = !!useFamilyCode();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  /** 足した・足せなかったことのお知らせ */
  const [message, setMessage] = useState("");
  /** さっき「買った」で消したもの（「元に戻す」用） */
  const [removed, setRemoved] = useState<ShoppingItem | null>(null);

  const newIds = newShoppingIds(items, device, inFamily);
  const newKey = newIds.join(",");

  // 相手が足したものを、見たことにする（この画面を開いているあいだは NEW を出しつづける）
  useEffect(() => {
    if (newKey) markShoppingSeen(items, newKey.split(","));
  }, [items, newKey]);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const name = draft.trim();
    if (!name) return;
    if (hasShopping(items, name)) {
      setMessage(`「${name}」はもう入っています`);
      return;
    }
    if (items.length >= MAX_SHOPPING) {
      setMessage(`${MAX_SHOPPING}件までです。買ったものを消してください`);
      return;
    }
    updateData((d) => addShopping(d, name, currentAuthor()));
    setDraft("");
    setMessage(`✓「${name}」を足しました`);
  };

  const bought = (item: ShoppingItem) => {
    updateData((d) => removeShopping(d, item.id));
    setRemoved(item);
    setMessage("");
  };

  const undo = () => {
    if (!removed) return;
    updateData((d) => restoreShopping(d, removed));
    setRemoved(null);
  };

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
            setMessage("");
          }}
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
    </div>
  );

  const notice = (
    <div aria-live="polite">
      {message && <p className="mt-2 text-base text-stone-700">{message}</p>}
      {removed && (
        <p className="mt-2 flex items-center gap-3 text-base text-stone-700">
          <span className="flex-1">✓「{removed.name}」を消しました</span>
          <button
            type="button"
            onClick={undo}
            className="min-h-11 shrink-0 rounded-full border-2 border-stone-400 bg-white px-4 text-base font-bold text-stone-700 transition active:scale-95"
          >
            元に戻す
          </button>
        </p>
      )}
    </div>
  );

  if (items.length === 0) {
    return (
      <section aria-label="買い足すもの" className="mt-4">
        {adding ? (
          <div className="rounded-2xl border-2 border-stone-200 bg-white p-4">
            <h2 className="text-lg font-bold">🛒 買い足すもの</h2>
            {form}
            {notice}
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
            {notice}
          </>
        )}
      </section>
    );
  }

  return (
    <section aria-label="買い足すもの" className="mt-4 rounded-2xl border-2 border-stone-200 bg-white p-4">
      <h2 className="text-lg font-bold">🛒 買い足すもの（{items.length}件）</h2>
      <ul className="mt-2 space-y-2">
        {items.map((item) => {
          const isNew = newIds.includes(item.id);
          // 家族で使っているときは、相手が足したものに名前を出す
          const byOther = inFamily && device && item.by.deviceId !== device.id;
          return (
            <li
              key={item.id}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                isNew ? "border-2 border-amber-500 bg-amber-50" : "bg-stone-50"
              }`}
            >
              <p className="min-w-0 flex-1 text-lg leading-snug">
                {isNew && (
                  <span className="mr-2 inline-block rounded-full bg-amber-600 px-2 align-middle text-sm font-bold text-white">
                    NEW
                  </span>
                )}
                <span className="break-words">{item.name}</span>
                {byOther && (
                  <span className="block text-base text-stone-500">
                    {displayName(item.by.name)}が足しました
                  </span>
                )}
              </p>
              <button
                type="button"
                onClick={() => bought(item)}
                aria-label={`${item.name}を買った`}
                className="min-h-11 shrink-0 rounded-full border-2 border-green-700 bg-white px-4 text-base font-bold text-green-800 transition active:scale-95"
              >
                ✓ 買った
              </button>
            </li>
          );
        })}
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
      {notice}
    </section>
  );
}
