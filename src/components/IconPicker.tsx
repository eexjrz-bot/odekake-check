"use client";

import { ICON_CHOICES } from "@/lib/presets";

/** 行き先のアイコンを選ぶ（選んだものは太い枠で表す） */
export function IconPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (icon: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label="アイコン" className="grid grid-cols-8 gap-1.5">
      {ICON_CHOICES.map((icon) => {
        const isOn = icon === value;
        return (
          <button
            key={icon}
            type="button"
            role="radio"
            aria-checked={isOn}
            aria-label={icon}
            onClick={() => onChange(icon)}
            className={`flex h-11 items-center justify-center rounded-lg text-2xl transition active:scale-90 ${
              isOn ? "border-[3px] border-orange-500 bg-orange-100" : "border-2 border-stone-200 bg-white"
            }`}
          >
            {icon}
          </button>
        );
      })}
    </div>
  );
}
