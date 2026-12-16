"use client";

import { useState } from "react";
import { refreshFromServer, useSyncError } from "@/lib/store";

/** 家族のリストを保存・読み込みできなかったときのお知らせ（「もう一度」で送りなおす） */
export function SyncNotice() {
  const error = useSyncError();
  const [retrying, setRetrying] = useState(false);
  if (!error) return null;

  const retry = async () => {
    setRetrying(true);
    await refreshFromServer();
    setRetrying(false);
  };

  return (
    <div role="alert" className="sticky top-0 z-20 bg-amber-100 px-4 py-3 text-amber-950 shadow">
      <div className="mx-auto flex max-w-md items-center gap-3">
        <p className="flex-1 text-base leading-snug">⚠️ {error}</p>
        <button
          type="button"
          onClick={retry}
          disabled={retrying}
          className="min-h-11 shrink-0 rounded-full bg-amber-700 px-4 text-base font-bold text-white active:scale-95 disabled:bg-amber-400"
        >
          {retrying ? "ためし中…" : "もう一度"}
        </button>
      </div>
    </div>
  );
}
