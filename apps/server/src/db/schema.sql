create table players (
    google_sub   text primary key,
    display_name text not null,
    created_at   timestamptz not null default now()
);

create table matches (
    id          uuid primary key default gen_random_uuid(),
    mode        text not null check (mode in ('casual', 'pvp')),
    finished_at timestamptz not null default now()
);

create table match_players (
    match_id       uuid not null references matches(id),
    google_sub     text not null references players(google_sub),
    score          int,
    rank           int,
    solved         int,
    fastest_buzz_ms int,
    won            boolean,
    fled           boolean not null default false,
    primary key (match_id, google_sub)
);

create index match_players_sub_idx on match_players (google_sub);