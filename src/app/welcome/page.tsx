"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loading } from "@/components/Loading";
import { PresetPicker } from "@/components/PresetPicker";
import { finishSetup } from "@/lib/places";
import { PRESETS } from "@/lib/presets";
import { updateData, useAppData } from "@/lib/store";

export default function WelcomePage() {
  const data = useAppData();
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);

  // もう選び終えている人はホームへ
  useEffect(() => {
    if (data?.setupDone) router.replace("/");
  }, [data, router]);

  if (!data || data.setupDone) return <Loading />;

  const toggle = (key: string) =>
    setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));

  const start = () => {
    // 表示している順番のまま登録する
    updateData((d) => finishSetup(d, PRESETS.filter((p) => selected.includes(p.key))));
    router.replace("/");
  };

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pb-32 pt-8">
      <h1 className="text-2xl font-bold">ようこそ！</h1>
      <p className="mt-2 leading-relaxed">
        よく行く行き先を選んでください。
        <br />
        あとから追加・変更もできます。
      </p>

      <div className="mt-6">
        <PresetPicker presets={PRESETS} selected={selected} onToggle={toggle} />
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-orange-100 bg-background/95 px-4 py-4">
        <div className="mx-auto max-w-md">
          <button
            type="button"
            onClick={start}
            disabled={selected.length === 0}
            className="min-h-14 w-full rounded-full bg-orange-500 text-lg font-bold text-white transition active:scale-95 disabled:bg-stone-300"
          >
            {selected.length === 0
              ? "行き先を選んでください"
              : `${selected.length}か所ではじめる`}
          </button>
        </div>
      </div>
    </main>
  );
}
