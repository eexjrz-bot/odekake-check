import Link from "next/link";

/** ホームへ戻るリンク */
export function BackLink() {
  return (
    <Link
      href="/"
      className="-ml-2 inline-flex min-h-11 items-center rounded-full px-2 text-base text-stone-600 active:bg-orange-100"
    >
      ← 行き先の一覧
    </Link>
  );
}
