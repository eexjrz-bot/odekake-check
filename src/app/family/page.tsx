"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { BackLink } from "@/components/BackLink";
import { DeviceNameEditor } from "@/components/DeviceNameEditor";
import { Loading } from "@/components/Loading";
import { formatCode, inviteUrl } from "@/lib/familyCode";
import { createFamilyFromLocal, leaveFamily, useAppData, useFamilyCode } from "@/lib/store";

/** 家族で使う（家族をつくる・家族コードと招待の表示） */
export default function FamilyPage() {
  const code = useFamilyCode();

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pb-10 pt-4">
      <BackLink />
      <h1 className="mt-2 text-2xl font-bold">👨‍👩‍👧 家族で使う</h1>
      <div className="mt-4 rounded-2xl bg-white p-4">
        <DeviceNameEditor />
      </div>
      {code === undefined ? <Loading /> : code ? <Invite code={code} /> : <CreateFamily />}
    </main>
  );
}

/** 家族をつくる前 */
function CreateFamily() {
  const data = useAppData();
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);

  const create = async () => {
    setCreating(true);
    setFailed(false);
    try {
      await createFamilyFromLocal();
    } catch {
      setFailed(true);
    }
    setCreating(false);
  };

  return (
    <>
      <p className="mt-4 rounded-2xl bg-white p-4 leading-relaxed">
        家族をつくると「家族コード」ができます。家族コードでつながったスマホどうしは、同じ行き先・持ち物・チェックを見られます。
      </p>
      <p className="mt-3 leading-relaxed">
        今のリスト{data ? `（行き先 ${data.places.length}個）` : ""}は、そのまま家族のリストになります。作り直さなくて大丈夫です。
      </p>

      <button
        type="button"
        onClick={create}
        disabled={creating || !data}
        className="mt-6 min-h-14 w-full rounded-full bg-orange-500 text-lg font-bold text-white transition active:scale-95 disabled:bg-stone-300"
      >
        {creating ? "つくっています…" : "家族をつくる"}
      </button>
      {failed && (
        <p role="alert" className="mt-3 rounded-xl bg-amber-100 p-3 text-amber-950">
          ⚠️ 家族をつくれませんでした。電波のよい所で、もう一度ためしてください。
        </p>
      )}

      <Link
        href="/join"
        className="mt-8 flex min-h-12 items-center justify-between gap-2 rounded-2xl border-2 border-stone-200 bg-white px-4 py-2 text-base transition active:scale-[0.98]"
      >
        <span>家族コードをもらった人は、こちら</span>
        <span aria-hidden className="text-stone-400">›</span>
      </Link>
    </>
  );
}

/** 家族をつくったあと：家族コード・QR コード・招待リンク */
function Invite({ code }: { code: string }) {
  const router = useRouter();
  const [url, setUrl] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);

  // 招待リンクと QR コードは、ブラウザの中で作る（自分のサイトのアドレスがわかるのはブラウザだけのため）
  useEffect(() => {
    const link = inviteUrl(window.location.origin, code);
    let active = true;
    QRCode.toDataURL(link, { margin: 1, width: 480 }).then((dataUrl) => {
      if (!active) return;
      setUrl(link);
      setQr(dataUrl);
      setCanShare(typeof navigator.share === "function");
    });
    return () => {
      active = false;
    };
  }, [code]);

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // コピーできないブラウザでは、リンクを選んで自分でコピーしてもらう
      window.prompt("このリンクをコピーしてください", url);
    }
  };

  const share = async () => {
    if (!url) return;
    try {
      await navigator.share({ title: "お出かけ持ち物チェック", text: "家族のリストに入ってね", url });
    } catch {
      // 送るのをやめたときなどは何もしない
    }
  };

  const leave = () => {
    const ok = window.confirm(
      "このスマホを家族から抜きますか？\n\n家族のリストは、このスマホに出なくなります（家族のスマホには残ります）。このスマホは、家族をつくる・入る前のリストに戻ります。\n\nもう一度入るには、家族コードが必要です。",
    );
    if (!ok) return;
    leaveFamily();
    router.replace("/");
  };

  return (
    <>
      <p className="mt-4 rounded-2xl bg-green-100 p-4 leading-relaxed text-green-900">
        ✓ 家族で使っています。このスマホでつけたチェックは、家族のスマホにも出ます。
      </p>

      <h2 className="mt-6 text-lg font-bold">家族を招待する</h2>
      <p className="mt-1 leading-relaxed text-stone-600">
        もう1人のスマホで QR コードを読みとるか、招待リンクを送ってください。
      </p>

      <div className="mt-4 flex justify-center rounded-2xl bg-white p-4">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element -- ブラウザの中で作った画像なので next/image は使わない
          <img src={qr} alt="招待用の QR コード" width={240} height={240} />
        ) : (
          <div className="flex h-60 w-60 items-center justify-center text-stone-500">QR コードを作っています…</div>
        )}
      </div>

      <div className="mt-4 space-y-3">
        <button
          type="button"
          onClick={copy}
          disabled={!url}
          className="min-h-12 w-full rounded-full border-2 border-orange-400 bg-white text-base font-bold text-orange-700 transition active:scale-95"
        >
          {copied ? "✓ コピーしました" : "🔗 招待リンクをコピー"}
        </button>
        {canShare && (
          <button
            type="button"
            onClick={share}
            className="min-h-12 w-full rounded-full bg-orange-500 text-base font-bold text-white transition active:scale-95"
          >
            📤 LINE などで送る
          </button>
        )}
      </div>

      <h2 className="mt-8 text-lg font-bold">家族コード</h2>
      <p className="mt-1 leading-relaxed text-stone-600">リンクを開けないときは、このコードを入力してもらいます。</p>
      <p className="mt-2 rounded-xl bg-white p-3 text-center font-mono text-xl font-bold tracking-wider select-all">
        {formatCode(code)}
      </p>
      <p className="mt-3 rounded-xl bg-amber-50 p-3 leading-relaxed text-amber-950">
        ⚠️ 家族コードや招待リンクを知っている人は、だれでもこのリストを見たり変えたりできます。家族以外には教えないでください。
      </p>

      <button
        type="button"
        onClick={leave}
        className="mt-10 min-h-12 w-full rounded-full border-2 border-red-300 bg-white text-base font-bold text-red-700 transition active:scale-95"
      >
        このスマホを家族から抜く
      </button>
    </>
  );
}
