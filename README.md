# お出かけ持ち物チェック

小さい子どもとのお出かけ用の、持ち物チェックアプリです。
行き先を選ぶだけで持ち物リストが出て、タップでチェックしながら準備できます。

要件は [requirements.md](./requirements.md) にまとめています。

## 使っている技術

- Next.js（App Router）＋ Tailwind CSS
- データはブラウザの中（localStorage）に保存します。サーバーには何も送りません

## 動かし方

```bash
npm install   # 必要な部品（パッケージ）を入れる。最初の1回だけ
npm run dev   # 開発用サーバーを起動
```

ブラウザで http://localhost:3000 を開きます。

## その他のコマンド

```bash
npm run build  # 本番用にビルド（公開用のファイルを作る）
npm run lint   # 書き方のチェック
```
