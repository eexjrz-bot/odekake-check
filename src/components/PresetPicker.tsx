"use client";

import type { Preset } from "@/lib/types";

type Props = {
  presets: Preset[];
  selected: string[];
  onToggle: (key: string) => void;
};

/** 用意された行き先を、タップで選ぶ（選んだものはチェックマークと枠で表す） */
export function PresetPicker({ presets, selected, onToggle }: Props) {
  return (
    <ul className="grid grid-cols-2 gap-3">
      {presets.map((preset) => {
        const isOn = selected.includes(preset.key);
        return (
          <li key={preset.key}>
            <button
              type="button"
              aria-pressed={isOn}
              onClick={() => onToggle(preset.key)}
              className={`relative flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 p-3 text-base font-bold transition active:scale-95 ${
                isOn
                  ? "border-orange-400 bg-orange-100"
                  : "border-stone-200 bg-white"
              }`}
            >
              <span className="text-3xl" aria-hidden>
                {preset.icon}
              </span>
              {preset.name}
              <span
                aria-hidden
                className={`absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 text-sm ${
                  isOn
                    ? "border-orange-500 bg-orange-500 text-white"
                    : "border-stone-300 bg-white text-transparent"
                }`}
              >
                ✓
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
