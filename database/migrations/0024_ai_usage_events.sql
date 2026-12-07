-- Jejak penggunaan AI per tenant dan environment (1 environment = 1 database).
-- Menyimpan token dan raw_cost_usd apa adanya dari penyedia LLM untuk audit RnD dan dasar kontrol biaya / markup kelak.

create table ai_usage_events (
    id uuid primary key,
    session_id varchar(120) not null,
    tenant_id varchar(120),
    environment_id varchar(120),
    legal_entity_id varchar(120),
    user_id varchar(120),
    model varchar(160) not null,
    provider varchar(120),
    is_byok boolean not null default false,
    steps integer not null default 1 check (steps >= 1),
    duration_ms integer not null default 0 check (duration_ms >= 0),
    prompt_tokens bigint not null default 0 check (prompt_tokens >= 0),
    completion_tokens bigint not null default 0 check (completion_tokens >= 0),
    cached_tokens bigint not null default 0 check (cached_tokens >= 0),
    total_tokens bigint not null default 0 check (total_tokens >= 0),
    raw_cost_usd numeric(18, 10),
    created_at timestamp(0) without time zone not null default now()
);

create index ai_usage_events_tenant_env_created_idx
    on ai_usage_events (tenant_id, environment_id, created_at desc);

create index ai_usage_events_created_idx
    on ai_usage_events (created_at desc);
