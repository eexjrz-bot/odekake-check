import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { PlaceView } from "./PlaceView";

// URL の [id] は画面側（PlaceView）で読む。
// cacheComponents が有効なので、読み込み中の表示（Suspense）で包む必要がある。
export default function PlacePage() {
  return (
    <Suspense fallback={<Loading />}>
      <PlaceView />
    </Suspense>
  );
}
