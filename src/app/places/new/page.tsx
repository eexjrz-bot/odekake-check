"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { IconPicker } from "@/components/IconPicker";
import { Loading } from "@/components/Loading";
import { addPresetPlace, createPlace, remainingPresets } from "@/lib/places";
import { PRESETS } from "@/lib/presets";
import { updateData, useAppData } from "@/lib/store";

/** 「もとにしない」を表す値 */
const NONE = "";

export default function NewPlacePage() {
  const data = useAppData();
  const router = useRouter();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("📍");
  const [baseId, setBaseId] = useState(NONE);

  if (!data) return <Loading />;

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    let newId = "";
    updateData((d) => {
      const result = createPlace(d, { name: trimmed, icon, baseId: baseId || undefined });
      newId = result.id;
      return result.data;
    });
    // 戻ってきたときのために、入力を空に戻しておく
    setName("");
    setIcon("📍");
    setBaseId(NONE);
    // 作った行き先を編集モードで開き、足りない物をすぐ足せるようにする
    router.replace(`/places/${newId}?edit=1`);
  };

  // 用意された行き先を1タップで追加して、その持ち物リストを開く
  const addPreset = (key: string) => {
    const preset = PRESETS.find((p) => p.key === key);
    if (!preset) return;
    let newId = "";
    updateData((d) => {
      const result = addPresetPlace(d, preset);
      newId = result.id;
      return result.data;
    });
    router.replace(`/places/${newId}`);
  };
  const presets = remainingPresets(data, PRESETS);

  const choices = [
    ...data.places.map((p) => ({
      id: p.id,
      label: `${p.name}の持ち物を使う`,
      icon: p.icon,
      items: p.items.map((i) => i.name),
      bag: p.bag,
    })),
    { id: NONE, label: "使わない（自分で全部入れる）", icon: "✏️", items: [] as string[], bag: undefined },
  ];

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pb-32 pt-4">
      <BackLink />
      <h1 className="mt-2 text-2xl font-bold">行き先を追加</h1>

      {presets.length > 0 && (
        <section className="mt-5">
          <h2 className="text-lg font-bold">用意された行き先から選ぶ</h2>
          <p className="mt-1 text-base text-stone-500">タップするとすぐ追加されます。</p>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {presets.map((preset) => (
              <li key={preset.key}>
                <button
                  type="button"
                  onClick={() => addPreset(preset.key)}
                  className="flex min-h-14 w-full items-center gap-2 rounded-xl border-2 border-stone-200 bg-white px-3 text-left text-base font-bold transition active:scale-95"
                >
                  <span aria-hidden className="text-2xl">
                    {preset.icon}
                  </span>
                  ＋ {preset.name}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-8 border-t-2 border-dashed border-orange-200 pt-6 text-lg font-bold">
            または、自分で作る
          </p>
        </section>
      )}

      <form onSubmit={create} className="mt-5 space-y-7">
        <section>
          <label htmlFor="place-name" className="text-lg font-bold">
            ① 行き先の名前
          </label>
          <input
            id="place-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例：おばあちゃんの家にお泊まり"
            className="mt-2 min-h-12 w-full rounded-xl border-2 border-stone-300 bg-white px-3 text-base focus:border-orange-400 focus:outline-none"
          />
        </section>

        <section>
          <h2 className="text-lg font-bold">② アイコン</h2>
          <div className="mt-2">
            <IconPicker value={icon} onChange={setIcon} />
          </div>
        </section>

        <section>
          <h2 className="text-lg font-bold">③ 似ている行き先はありますか？</h2>
          <p className="mt-1 text-base text-stone-500">
            選んだ行き先の持ち物を、そのままコピーします。あとから足したり消したりできます。
          </p>
          <div role="radiogroup" aria-label="似ている行き先" className="mt-3 space-y-2">
            {choices.map((c) => {
              const isOn = c.id === baseId;
              return (
                <div key={c.id || "none"}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isOn}
                    onClick={() => setBaseId(c.id)}
                    className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-3 text-left text-base transition active:scale-[0.98] ${
                      isOn ? "border-[3px] border-orange-500 bg-orange-50" : "border-2 border-stone-200 bg-white"
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                        isOn ? "border-orange-500" : "border-stone-400"
                      }`}
                    >
                      {isOn && <span className="h-3 w-3 rounded-full bg-orange-500" />}
                    </span>
                    <span aria-hidden className="text-2xl">
                      {c.icon}
                    </span>
                    <span className="flex-1 font-bold">{c.label}</span>
                    {c.id !== NONE && (
                      <span className="text-stone-500">{c.items.length}個</span>
                    )}
                  </button>
                  {isOn && c.id !== NONE && <CopyPreview items={c.items} bag={c.bag} />}
                </div>
              );
            })}
          </div>
        </section>

        <div className="fixed inset-x-0 bottom-0 border-t border-orange-100 bg-background/95 px-4 py-4">
          <div className="mx-auto max-w-md">
            <button
              type="submit"
              disabled={!name.trim()}
              className="min-h-14 w-full rounded-full bg-orange-500 text-lg font-bold text-white transition active:scale-95 disabled:bg-stone-300"
            >
              {name.trim() ? "この内容で作る" : "名前を入れてください"}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}

/** 何個まで名前を見せるか */
const PREVIEW_COUNT = 8;

/** コピーされる持ち物を、先に少しだけ見せる */
function CopyPreview({ items, bag }: { items: string[]; bag?: string }) {
  const bagNote = bag && <p className="mt-2 text-base text-stone-600">🎒 バッグ（{bag}）も引き継ぎます</p>;
  if (items.length === 0) {
    return (
      <div className="mx-2 rounded-b-xl bg-orange-50 px-3 py-2 text-base text-stone-600">
        <p>この行き先には、まだ持ち物がありません。</p>
        {bagNote}
      </div>
    );
  }
  const shown = items.slice(0, PREVIEW_COUNT);
  const rest = items.length - shown.length;
  return (
    <div aria-live="polite" className="mx-2 rounded-b-xl bg-orange-50 px-3 pb-3 pt-2">
      <p className="text-base font-bold text-stone-600">コピーされる持ち物</p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {shown.map((name, i) => (
          <li key={i} className="rounded-full border border-orange-200 bg-white px-2.5 py-0.5 text-base">
            {name}
          </li>
        ))}
        {rest > 0 && <li className="px-1 py-0.5 text-base text-stone-500">ほか{rest}個</li>}
      </ul>
      {bagNote}
    </div>
  );
}
