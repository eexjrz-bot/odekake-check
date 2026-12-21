"use client";

import { useEffect, useRef, useState } from "react";

/** クリア画面を出しておく時間（ミリ秒） */
const SHOW_MS = 5000;
/** ★の数 */
const STAR_COUNT = 3;
/** 紙吹雪の数 */
const CONFETTI_COUNT = 30;
const CONFETTI_COLORS = ["#f43f5e", "#facc15", "#22c55e", "#3b82f6", "#a855f7", "#ffffff"];

/**
 * 紙吹雪1枚ずつの位置・遅れ・速さ。毎回同じ並びでよいので、乱数ではなく番号から決める
 * （画面を描くたびに変わらないようにするため）
 */
const CONFETTI = Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 13) % 15) / 10,
  duration: 2.5 + (i % 5) * 0.35,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  wide: i % 3 === 0,
}));

/**
 * 全部そろったときの、ゲームのクリアのような全画面の表示。
 * 5秒で自動で閉じる。画面のどこをタップしても、すぐ閉じる。音は鳴らさない。
 * 「動きを減らす」設定の人には、光・紙吹雪・バーを出さず、文字と★だけにする
 */
export function ClearCelebration({
  placeName,
  total,
  firstTime,
  onClose,
}: {
  placeName: string;
  total: number;
  /** このスマホで、はじめてクリアした行き先か（「🏅 実績解除」を出す） */
  firstTime: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [secondsLeft, setSecondsLeft] = useState(SHOW_MS / 1000);
  // 親が描きなおされても、タイマーを最初からやり直さないように、閉じる処理は ref に入れておく
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    // 画面読み上げで「準備クリア」と読まれるように、出たらこの画面に移る
    ref.current?.focus();
    const timer = setTimeout(() => closeRef.current(), SHOW_MS);
    const tick = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      clearInterval(tick);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-title"
      tabIndex={-1}
      onClick={() => onClose()}
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-linear-to-b from-amber-500 to-orange-700 px-6 text-center outline-none"
    >
      {/* 放射状の光 */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[250vmax] w-[250vmax] animate-[clear-rays_24s_linear_infinite] bg-[repeating-conic-gradient(rgba(255,255,255,0.22)_0deg_8deg,transparent_8deg_20deg)] motion-reduce:hidden"
      />

      {/* 紙吹雪 */}
      <div aria-hidden className="pointer-events-none absolute inset-0 motion-reduce:hidden">
        {CONFETTI.map((c, i) => (
          <span
            key={i}
            className="absolute -top-6 block animate-[clear-confetti_3s_linear_both] rounded-sm"
            style={{
              left: `${c.left}%`,
              width: c.wide ? 14 : 8,
              height: c.wide ? 8 : 14,
              backgroundColor: c.color,
              animationDelay: `${c.delay}s`,
              animationDuration: `${c.duration}s`,
            }}
          />
        ))}
      </div>

      <div className="relative">
        <p id="clear-title" className="text-5xl font-black tracking-wide text-white drop-shadow-[0_3px_0_rgba(124,45,18,0.6)]">
          準備クリア！
        </p>

        {/* ★が1つずつ出る */}
        <p className="mt-4 flex justify-center gap-3 text-6xl text-yellow-200 drop-shadow-[0_3px_0_rgba(124,45,18,0.5)]">
          <span className="sr-only">星{STAR_COUNT}つ</span>
          {Array.from({ length: STAR_COUNT }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className="inline-block animate-[clear-star_0.5s_ease-out_both] motion-reduce:animate-none"
              style={{ animationDelay: `${0.4 + i * 0.35}s` }}
            >
              ★
            </span>
          ))}
        </p>

        {/* リザルト */}
        <div className="mx-auto mt-6 w-64 rounded-2xl bg-white/95 px-4 py-3 text-stone-800 shadow-lg">
          <p className="text-base font-bold text-stone-500">{placeName}の持ち物</p>
          <p className="text-3xl font-black">
            {total} / {total}
          </p>
          <p className="text-base font-bold">ぜんぶ そろった！</p>
        </div>

        {firstTime && (
          <div
            className="mx-auto mt-4 w-64 animate-[pop_0.4s_ease-out_both] rounded-2xl border-4 border-yellow-300 bg-amber-900 px-4 py-3 text-white shadow-lg motion-reduce:animate-none"
            style={{ animationDelay: "1.6s" }}
          >
            <p className="text-xl font-black">🏅 実績解除</p>
            <p className="mt-1 text-base">はじめて「{placeName}」をクリア！</p>
          </div>
        )}
      </div>

      {/* 残り時間 */}
      <p className="absolute inset-x-0 bottom-6 text-base font-bold text-white" aria-hidden>
        タップで閉じる（あと{secondsLeft}秒）
      </p>
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-2 origin-left animate-[clear-timer_5s_linear_forwards] bg-white/90 motion-reduce:hidden"
      />
    </div>
  );
}
