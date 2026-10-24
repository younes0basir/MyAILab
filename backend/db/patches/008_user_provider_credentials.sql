-- Per-user encrypted provider API keys (BYOK). Applied at runtime via ensureSchema.

CREATE TABLE IF NOT EXISTS user_provider_credentials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    provider_code VARCHAR(50) NOT NULL,
    credential_lane VARCHAR(32) NOT NULL DEFAULT 'default',

    secret_ciphertext TEXT NOT NULL,
    key_hint VARCHAR(8) NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT user_provider_credentials_unique
        UNIQUE (user_id, provider_code, credential_lane)
);

CREATE INDEX IF NOT EXISTS idx_user_provider_credentials_user
    ON user_provider_credentials(user_id);
