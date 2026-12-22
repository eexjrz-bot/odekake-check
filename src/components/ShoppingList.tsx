"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode, type Ref } from "react";
import { DeviceNameEditor } from "@/components/DeviceNameEditor";
import {
  currentAuthor,
  displayName,
  markShoppingSeen,
  newShoppingIds,
  useDevice,
  type DeviceData,
} from "@/lib/device";
import {
  activeShopping,
  addShopping,
  BOUGHT_KEEP_DAYS,
  findRecentBought,
  hasShopping,
  markShoppingBought,
  MAX_SHOPPING,
  MAX_SHOPPING_NAME_LENGTH,
  recentBought,
  removeExpiredShopping,
  unmarkShoppingBought,
} from "@/lib/places";
import { updateData, useFamilyCode } from "@/lib/store";
import type { ShoppingItem } from "@/lib/types";
import { formatDay, formatWhen } from "@/lib/when";

/** 足した行を薄い緑にしておく時間（ミリ秒） */
const ADDED_HIGHLIGHT_MS = 3000;
/** 「買った」行を、その場に残しておく時間（ミリ秒）。そのあと「買ったもの」欄に移る */
const BOUGHT_KEEP_MS = 5000;
/** 「買った」行が薄くなって消えるのにかける時間（ミリ秒。BOUGHT_KEEP_MS の最後のこの時間で薄くする） */
const BOUGHT_FADE_MS = 500;

/** 一覧の並び（足した順。データの並びと同じ） */
const byAdded = (a: ShoppingItem, b: ShoppingItem) =>
  a.addedAt.localeCompare(b.addedAt) || a.id.localeCompare(b.id);

/** うまく足せなかったときの知らせ。canForce のときは［それでも足す］を出す */
type AddError = { text: string; canForce?: boolean };

/**
 * だれが買ったか（「ママ」「パパ」。自分のときも名前で出す）。
 * 家族で使っていないときは自分用の一覧なので、空にする
 */
function buyerName(item: ShoppingItem, inFamily: boolean): string {
  if (!inFamily || !item.bought) return "";
  return displayName(item.bought.by.name);
}

/** 買ったものの行に出す「購入：ママ」。家族で使っていないときは「買った」 */
function boughtLabel(item: ShoppingItem, inFamily: boolean): string {
  const who = buyerName(item, inFamily);
  return who ? `購入：${who}` : "買った";
}

/**
 * ホームの「🛒 買い足すもの」。家族全体で1つの一覧（家族で使っていないときは自分用）。
 * 買ったものは消さずに、下の「✓ 買ったもの」欄に3日のあいだ残す。
 * 何もないときは小さく「＋ 買い足すものを書く」だけを出す
 */
export function ShoppingList({ items }: { items: ShoppingItem[] }) {
  const device = useDevice();
  const inFamily = !!useFamilyCode();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  /** うまく足せなかったときの知らせ（入力欄のすぐ下に1つだけ出す） */
  const [error, setError] = useState<AddError | null>(null);
  /** さっき足した行の id（数秒だけ薄い緑にする） */
  const [addedId, setAddedId] = useState<string | null>(null);
  /** 「買った」を押したばかりの行の id。少しのあいだ、その場でグレーにして「元に戻す」を出す */
  const [justBought, setJustBought] = useState<string[]>([]);
  /** 「買ったもの」欄を開いているか（ふだんはたたんでおく） */
  const [boughtOpen, setBoughtOpen] = useState(false);
  /** 画面の読み上げ用の知らせ（目には見えない） */
  const [announce, setAnnounce] = useState("");

  const active = activeShopping(items);
  const bought = recentBought(items);
  const newIds = newShoppingIds(active, device, inFamily);
  const newKey = newIds.join(",");
  // 買ってから3日たったものがあるか（画面には出さず、データからも消す）
  const hasExpired = items.filter((s) => s.bought).length !== bought.length;

  // 相手が足したものを、見たことにする（この画面を開いているあいだは NEW を出しつづける）
  useEffect(() => {
    if (newKey) markShoppingSeen(items, newKey.split(","));
  }, [items, newKey]);

  // 買ってから3日たったものを消す
  useEffect(() => {
    if (hasExpired) updateData((d) => removeExpiredShopping(d));
  }, [hasExpired]);

  // 足した行の薄い緑は、数秒で元に戻す
  useEffect(() => {
    if (!addedId) return;
    const timer = setTimeout(() => setAddedId(null), ADDED_HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [addedId]);

  /** 足す。force のときは、3日以内に買ったものと同じ名前でも足す（［それでも足す］） */
  const add = (force: boolean) => {
    const name = draft.trim();
    if (!name) return;
    if (hasShopping(items, name)) {
      setError({ text: `「${name}」はもう入っています` });
      return;
    }
    const recent = force ? undefined : findRecentBought(items, name);
    if (recent?.bought) {
      const day = formatDay(recent.bought.at);
      const who = buyerName(recent, inFamily);
      setError({
        text: who ? `「${name}」は${day}、${who}が買いました` : `「${name}」は${day}買いました`,
        canForce: true,
      });
      return;
    }
    if (items.length >= MAX_SHOPPING) {
      setError({ text: `${MAX_SHOPPING}件までです。買ったものが消えるまで待ってください` });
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
    setError(null);
    if (result.id) {
      setAddedId(result.id);
      setAnnounce(`「${name}」を足しました`);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    add(false);
  };

  const markBought = (item: ShoppingItem) => {
    updateData((d) => markShoppingBought(d, item.id, currentAuthor()));
    setJustBought((ids) => [...ids.filter((id) => id !== item.id), item.id]);
    setError(null);
    setAnnounce(`「${item.name}」を買ったものに移しました。元に戻すこともできます`);
  };

  const undo = (item: ShoppingItem) => {
    updateData((d) => unmarkShoppingBought(d, item.id));
    setJustBought((ids) => ids.filter((id) => id !== item.id));
    setError(null);
    setAnnounce(`「${item.name}」を買い足すものに戻しました`);
  };

  /** 「買った」を押したばかりの行を、「買ったもの」欄に移す */
  const settle = (item: ShoppingItem) => {
    setJustBought((ids) => ids.filter((id) => id !== item.id));
  };

  // 上の一覧に出す行：まだ買っていないものと、「買った」を押したばかりのもの（もとの位置に出す）
  const rows = [...active, ...bought.filter((s) => justBought.includes(s.id))].sort(byAdded);
  // 「買ったもの」欄に出す行（押したばかりで、まだ上に出しているものは入れない）
  const boughtRows = bought.filter((s) => !justBought.includes(s.id));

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
      <form onSubmit={submit} className="flex gap-2">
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
            setError(null);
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
        <div id="shopping-error" role="alert" className="mt-1 flex items-center gap-2">
          <p className="flex-1 text-base font-bold text-red-700">⚠️ {error.text}</p>
          {error.canForce && (
            <button
              type="button"
              onClick={() => add(true)}
              className="min-h-11 shrink-0 rounded-full border-2 border-orange-500 bg-white px-4 text-base font-bold text-orange-700 transition active:scale-95"
            >
              それでも足す
            </button>
          )}
        </div>
      )}
    </div>
  );

  // 読み上げ用の知らせ（目には見えない。見た目は、行の色やボタンの変化で伝える）
  const liveRegion = (
    <p aria-live="polite" className="sr-only">
      {announce}
    </p>
  );

  if (rows.length === 0 && boughtRows.length === 0) {
    return (
      <section aria-label="買い足すもの" className="mt-4">
        {adding ? (
          <div className="rounded-2xl border-2 border-stone-200 bg-white p-4">
            <h2 className="text-lg font-bold">🛒 買い足すもの</h2>
            {form}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-11 items-center rounded-full px-3 text-base font-bold text-stone-600 transition active:bg-orange-100"
          >
            🛒 ＋ 買い足すものを書く
          </button>
        )}
        {liveRegion}
      </section>
    );
  }

  return (
    <section aria-label="買い足すもの" className="mt-4 rounded-2xl border-2 border-stone-200 bg-white p-4">
      <h2 className="text-lg font-bold">
        🛒 買い足すもの{active.length > 0 && `（${active.length}件）`}
      </h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-base text-stone-500">今は、買い足すものはありません。</p>
      ) : (
        // 5件ぐらいまでの高さにして、それより多いときは枠の中だけスクロールする（行き先が下に埋もれないように）
        <ul className="mt-2 max-h-[21rem] space-y-2 overflow-y-auto overscroll-contain">
          {rows.map((item) =>
            item.bought ? (
              <JustBoughtRow
                key={item.id}
                item={item}
                label={boughtLabel(item, inFamily)}
                onUndo={() => undo(item)}
                onSettle={() => settle(item)}
              />
            ) : (
              <ShoppingRow
                key={item.id}
                item={item}
                isNew={newIds.includes(item.id)}
                isAdded={item.id === addedId}
                // 家族で使っているときは、だれが足したかを出す（自分のときも名前で出す）
                adder={inFamily ? displayName(item.by.name) : ""}
                onBought={() => markBought(item)}
              />
            ),
          )}
        </ul>
      )}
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
      {boughtRows.length > 0 && (
        <BoughtSection
          items={boughtRows}
          device={device}
          inFamily={inFamily}
          open={boughtOpen}
          onToggle={() => setBoughtOpen((o) => !o)}
          onUndo={undo}
        />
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
  rowRef,
}: {
  className: string;
  children: ReactNode;
  button: ReactNode;
  rowRef?: Ref<HTMLLIElement>;
}) {
  return (
    <li ref={rowRef} className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2 ${className}`}>
      <p className="min-w-0 flex-1 text-lg leading-snug">{children}</p>
      {button}
    </li>
  );
}

/** グレーの行の「元に戻す」ボタン */
function UndoButton({ name, onUndo }: { name: string; onUndo: () => void }) {
  return (
    <button
      type="button"
      onClick={onUndo}
      aria-label={`${name}を買い足すものに戻す`}
      className="min-h-11 shrink-0 rounded-full border-2 border-stone-500 bg-white px-4 text-base font-bold text-stone-700 transition active:scale-95"
    >
      ↩ 元に戻す
    </button>
  );
}

/** ふつうの行。相手が足したものは「NEW」、さっき足したものは数秒だけ薄い緑と「＋ 追加」 */
function ShoppingRow({
  item,
  isNew,
  isAdded,
  adder,
  onBought,
}: {
  item: ShoppingItem;
  isNew: boolean;
  isAdded: boolean;
  /** 足した人の名前。家族で使っていないときは空 */
  adder: string;
  onBought: () => void;
}) {
  const ref = useRef<HTMLLIElement>(null);

  // 足した行が枠の外（スクロールの下）にあるときは、見えるところまで動かす
  useEffect(() => {
    if (!isAdded) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [isAdded]);

  const look = isNew
    ? "border-amber-500 bg-amber-50"
    : isAdded
      ? "border-green-300 bg-green-50"
      : "border-transparent bg-stone-50";
  return (
    <RowFrame
      rowRef={ref}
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
      {adder && <span className="block text-base text-stone-500">追加：{adder}</span>}
    </RowFrame>
  );
}

/**
 * 「買った」を押したばかりの行。その場でグレーと取り消し線にして、右のボタンを「元に戻す」にする。
 * 少したつと薄くなって、「買ったもの」欄に移る（「動きを減らす」設定の人には、薄くする動きを出さない）
 */
function JustBoughtRow({
  item,
  label,
  onUndo,
  onSettle,
}: {
  item: ShoppingItem;
  /** 「購入：ママ」または「買った」 */
  label: string;
  onUndo: () => void;
  onSettle: () => void;
}) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const fade = setTimeout(() => setLeaving(true), BOUGHT_KEEP_MS - BOUGHT_FADE_MS);
    const done = setTimeout(onSettle, BOUGHT_KEEP_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(done);
    };
    // 行を出したときに1回だけ時間をはかる（onSettle は描くたびに新しくなるので入れない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <RowFrame
      className={`border-stone-200 bg-stone-100 text-stone-600 motion-safe:transition-opacity motion-safe:duration-500 ${
        leaving ? "motion-safe:opacity-0" : ""
      }`}
      button={<UndoButton name={item.name} onUndo={onUndo} />}
    >
      <span className="break-words line-through">{item.name}</span>
      <span className="block text-base">{label}</span>
    </RowFrame>
  );
}

/**
 * 一覧の下の「✓ 買ったもの」欄。ふだんはたたんでおき、押すと開く。
 * 家族が買ったものがあるときは、見出しと枠の色を変えて気づけるようにする
 */
function BoughtSection({
  items,
  device,
  inFamily,
  open,
  onToggle,
  onUndo,
}: {
  items: ShoppingItem[];
  device: DeviceData | null;
  inFamily: boolean;
  open: boolean;
  onToggle: () => void;
  onUndo: (item: ShoppingItem) => void;
}) {
  const byFamily = inFamily
    ? items.filter((s) => !device || s.bought!.by.deviceId !== device.id).length
    : 0;
  const label =
    byFamily === 0
      ? `買ったもの（${items.length}件）`
      : byFamily === items.length
        ? `家族が買ったもの（${items.length}件）`
        : `買ったもの（${items.length}件・うち家族が${byFamily}件）`;

  return (
    <div className="mt-4 border-t-2 border-stone-200 pt-3">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls="bought-list"
        className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-base font-bold transition active:scale-[0.98] ${
          byFamily > 0 ? "border-2 border-sky-400 bg-sky-50 text-sky-900" : "text-stone-600"
        }`}
      >
        <span className="flex-1">✓ {label}</span>
        <span aria-hidden>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div id="bought-list">
          <ul className="mt-2 space-y-2">
            {items.map((item) => (
              <RowFrame
                key={item.id}
                className="border-stone-200 bg-stone-100 text-stone-600"
                button={<UndoButton name={item.name} onUndo={() => onUndo(item)} />}
              >
                <span className="break-words line-through">{item.name}</span>
                <span className="block text-base">
                  {boughtLabel(item, inFamily)}・
                  <span className="whitespace-nowrap">{formatWhen(item.bought!.at)}</span>
                </span>
              </RowFrame>
            ))}
          </ul>
          <p className="mt-2 text-base text-stone-500">
            買ってから{BOUGHT_KEEP_DAYS}日たつと、自動で消えます。
          </p>
        </div>
      )}
    </div>
  );
}
