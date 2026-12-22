"use client";

import { useState, type FormEvent } from "react";
import { MAX_NAME_LENGTH, setDeviceName, useDevice } from "@/lib/device";

/** この端末の名前（ママ・パパなど）を付ける・変える */
export function DeviceNameEditor({ onSaved }: { onSaved?: () => void }) {
  const device = useDevice();
  // 入力中の名前。まだ何も打っていないときは、保存してある名前を出す
  const [draft, setDraft] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (!device) return null;
  const value = draft ?? device.name;
  const changed = value.trim() !== device.name;

  const save = (e: FormEvent) => {
    e.preventDefault();
    setDeviceName(value);
    setDraft(null);
    setSaved(true);
    onSaved?.();
  };

  return (
    <form onSubmit={save}>
      <label htmlFor="device-name" className="text-base font-bold">
        このスマホの名前
      </label>
      <p className="text-base leading-relaxed text-stone-500">
        メモなどに「パパからのメモ」のように出ます。
      </p>
      <div className="mt-1 flex gap-2">
        <input
          id="device-name"
          value={value}
          maxLength={MAX_NAME_LENGTH}
          placeholder="例：ママ・パパ"
          onChange={(e) => {
            setDraft(e.target.value);
            setSaved(false);
          }}
          className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-stone-300 bg-white px-3 text-base focus:border-orange-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!changed}
          className="min-h-12 shrink-0 rounded-full bg-orange-500 px-5 text-base font-bold text-white transition active:scale-95 disabled:bg-stone-300"
        >
          保存
        </button>
      </div>
      <p aria-live="polite" className="mt-1 min-h-6 text-base text-green-800">
        {saved && "✓ 保存しました"}
      </p>
    </form>
  );
}
