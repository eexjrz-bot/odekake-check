-- お出かけ持ち物チェック：夫婦で共有（F-09）用のテーブル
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

-- RLS（行ごとの読み書きの許可を決めるしくみ）をオンにする。
-- 許可のルールは作らない＝秘密のキーを持つサーバーだけが読み書きできる。
alter table families enable row level security;
alter table places   enable row level security;
alter table items    enable row level security;

-- 読み書きの権限（GRANT）。
-- 最近の Supabase は、SQL で作ったテーブルに権限を自動では付けないので、ここで付ける。
-- 秘密のキー（service_role）にだけ読み書きを許し、
-- 公開用のキー（anon・authenticated）からは、念のため権限をはっきり取り上げておく。
grant select, insert, update, delete on families, places, items to service_role;
revoke all on families, places, items from anon, authenticated;
