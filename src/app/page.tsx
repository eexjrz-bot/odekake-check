"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loading } from "@/components/Loading";
import { useAppData } from "@/lib/store";

export default function Home() {
  const data = useAppData();
  const router = useRouter();

  // はじめての人は、行き先選びへ
  useEffect(() => {
    if (data && !data.setupDone) router.replace("/welcome");
  }, [data, router]);

  if (!data || !data.setupDone) return <Loading />;

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
      <h1 className="text-2xl font-bold">お出かけ持ち物チェック</h1>
    </main>
  );
}
