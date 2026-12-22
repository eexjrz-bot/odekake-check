-- お出かけ持ち物チェック：夫婦で共有（F-09）と、バッグ・メモ・クリア・買い足すもの（F-14〜F-18）用のテーブル
-- Supabase の SQL Editor に丸ごと貼り付けて「Run」を押してください。
-- 「if not exists」を付けているので、2回実行してもエラーにはなりません。

-- 家族（家族コードそのものは保存せず、元に戻せない形に変えた値＝ハッシュだけを保存する）
create table if not exists families (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  created_at timestamptz not null default now()
);

-- 行き先
create table if not exists places (
  family_id uuid not null references families(id) on delete cascade,
  id text not null,
  name text not null,
  icon text not null,
  -- 何日分か（＝泊数＋1。日帰りは 1）。画面では「2泊3日」のように泊数で出す
  days int not null default 1 check (days between 1 and 30),
  position int not null default 0,
  primary key (family_id, id)
);

-- 持ち物
create table if not exists items (
  family_id uuid not null,
  place_id text not null,
  id text not null,
  name text not null,
  checked boolean not null default false,
  count int check (count > 0),
  unit text,
  per_day boolean not null default false,
  position int not null default 0,
  primary key (family_id, id),
  foreign key (family_id, place_id) references places(family_id, id) on delete cascade
);

-- ここから下は、あとから足したもの（バッグ・メモ・クリア・買い足すもの）。
-- 前に一度実行した人も、ファイルを丸ごと貼り付けて、もう一度「Run」を押せば足されます。

-- 行き先に入れるバッグ（例：青いリュック）
alter table places add column if not exists bag text check (char_length(bag) between 1 and 30);

-- 持ち物の「1泊あたり」（泊数分をかけ算する。per_day＝1日あたり＝泊数＋1日分 とは同時に true にしない）
alter table items add column if not exists per_night boolean not null default false;

-- 行き先ごとの、家族へのメモ（行き先1つにつき1行）。
-- places とは別のテーブルにして、メモとほかの変更が重なっても、互いに上書きしないようにしている
create table if not exists place_memos (
  family_id uuid not null,
  place_id text not null,
  text text not null check (char_length(text) between 1 and 500),
  by_device text not null,
  by_name text not null default '',
  updated_at timestamptz not null,
  primary key (family_id, place_id),
  foreign key (family_id, place_id) references places(family_id, id) on delete cascade
);

-- 行き先ごとの、最後に「準備クリア」した記録（行き先1つにつき1行）
create table if not exists place_clears (
  family_id uuid not null,
  place_id text not null,
  by_device text not null,
  by_name text not null default '',
  cleared_at timestamptz not null,
  primary key (family_id, place_id),
  foreign key (family_id, place_id) references places(family_id, id) on delete cascade
);

-- 買い足すもの（行き先ごとではなく、家族全体で1つの一覧）
create table if not exists shopping_items (
  family_id uuid not null references families(id) on delete cascade,
  id text not null,
  name text not null check (char_length(name) between 1 and 100),
  by_device text not null,
  by_name text not null default '',
  added_at timestamptz not null,
  primary key (family_id, id)
);

-- 買い足すものの「だれが・いつ買ったか」。まだ買っていないときは3つとも空（null）。
-- 買ったものは消さずに「買ったもの」欄に3日のあいだ残す（3日たったら画面が消す）
alter table shopping_items add column if not exists bought_by_device text;
alter table shopping_items add column if not exists bought_by_name text;
alter table shopping_items add column if not exists bought_at timestamptz;

-- RLS（行ごとの読み書きの許可を決めるしくみ）をオンにする。
-- 許可のルールは作らない＝秘密のキーを持つサーバーだけが読み書きできる。
alter table families enable row level security;
alter table places   enable row level security;
alter table items    enable row level security;
alter table place_memos    enable row level security;
alter table place_clears   enable row level security;
alter table shopping_items enable row level security;

-- 読み書きの権限（GRANT）。
-- 最近の Supabase は、SQL で作ったテーブルに権限を自動では付けないので、ここで付ける。
-- 秘密のキー（service_role）にだけ読み書きを許し、
-- 公開用のキー（anon・authenticated）からは、念のため権限をはっきり取り上げておく。
grant select, insert, update, delete
  on families, places, items, place_memos, place_clears, shopping_items to service_role;
revoke all
  on families, places, items, place_memos, place_clears, shopping_items from anon, authenticated;
