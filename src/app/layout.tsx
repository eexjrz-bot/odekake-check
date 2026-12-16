import type { Metadata, Viewport } from "next";
import { SyncNotice } from "@/components/SyncNotice";
import "./globals.css";

export const metadata: Metadata = {
  title: "お出かけ持ち物チェック",
  description: "行き先を選ぶだけで持ち物リストが出て、タップでチェックできるアプリ",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fff7ed",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <SyncNotice />
        {children}
      </body>
    </html>
  );
}
