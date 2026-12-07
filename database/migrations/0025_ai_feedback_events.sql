-- Evaluasi kualitas jawaban AI (thumbs up / thumbs down) per pesan asisten CoMetta.
create table ai_feedback_events (
    id uuid primary key,
    session_id varchar(120) not null,
    message_key varchar(60) not null,
    rating varchar(10) not null check (rating in ('up', 'down')),
    tenant_id varchar(120),
    environment_id varchar(120),
    user_id varchar(120),
    user_name varchar(255),
    model varchar(160) not null,
    prompt_text text,
    assistant_text text,
    screen_path varchar(255),
    updated_at timestamp(0) without time zone not null default now(),
    created_at timestamp(0) without time zone not null default now()
);

create unique index ai_feedback_events_session_msg_uidx
    on ai_feedback_events (session_id, message_key);

create index ai_feedback_events_rating_created_idx
    on ai_feedback_events (rating, created_at desc);

create index ai_feedback_events_tenant_created_idx
    on ai_feedback_events (tenant_id, created_at desc);
