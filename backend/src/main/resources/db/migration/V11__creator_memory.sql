CREATE TABLE creator_memory (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    revision UUID NOT NULL,
    profile TEXT NOT NULL
);
