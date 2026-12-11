CREATE TABLE cloud_access (
    user_id UUID PRIMARY KEY REFERENCES users ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE cloud_usage (
    day_utc DATE PRIMARY KEY,
    prompts INTEGER NOT NULL DEFAULT 0,
    audio_seconds INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE audio_parts (
    video_id UUID NOT NULL REFERENCES videos ON DELETE CASCADE,
    part INTEGER NOT NULL,
    model TEXT NOT NULL,
    transcript TEXT NOT NULL,
    PRIMARY KEY (video_id,part,model)
);
CREATE TABLE post_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID NOT NULL REFERENCES videos ON DELETE CASCADE,
    title TEXT NOT NULL,
    channel TEXT NOT NULL,
    body TEXT NOT NULL,
    planned DATE,
    published BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX drafts_video ON post_drafts(video_id);
CREATE TABLE publish_kits (
    video_id UUID NOT NULL REFERENCES videos ON DELETE CASCADE,
    fingerprint TEXT NOT NULL,
    content TEXT NOT NULL,
    PRIMARY KEY(video_id,fingerprint)
);
