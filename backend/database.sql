-- ============================================================
-- MY AI LAB
-- Production-ready PostgreSQL / Neon Database
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM (
    'USER',
    'ADMIN'
);

CREATE TYPE user_status AS ENUM (
    'ACTIVE',
    'SUSPENDED',
    'BANNED',
    'DELETED'
);

CREATE TYPE subscription_status AS ENUM (
    'TRIALING',
    'ACTIVE',
    'PAST_DUE',
    'CANCELED',
    'EXPIRED'
);

CREATE TYPE plan_interval AS ENUM (
    'MONTHLY',
    'YEARLY',
    'LIFETIME'
);

CREATE TYPE credit_transaction_type AS ENUM (
    'SUBSCRIPTION_GRANT',
    'MONTHLY_RESET',
    'GENERATION',
    'REFUND',
    'BONUS',
    'ADMIN_ADJUSTMENT',
    'EXPIRATION'
);

CREATE TYPE ai_generation_type AS ENUM (
    'CHAT',
    'IMAGE',
    'VIDEO',
    'CODE'
);

CREATE TYPE generation_status AS ENUM (
    'PENDING',
    'QUEUED',
    'PROCESSING',
    'COMPLETED',
    'FAILED',
    'CANCELED'
);

CREATE TYPE ai_provider_type AS ENUM (
    'NVIDIA_NIM',
    'CLOUDINARY',
    'AGNES',
    'PUTER',
    'MOCK'
);

CREATE TYPE asset_type AS ENUM (
    'IMAGE',
    'VIDEO',
    'AUDIO',
    'FILE',
    'CODE'
);

CREATE TYPE asset_visibility AS ENUM (
    'PRIVATE',
    'PUBLIC'
);

CREATE TYPE job_status AS ENUM (
    'QUEUED',
    'PROCESSING',
    'COMPLETED',
    'FAILED',
    'CANCELED'
);

CREATE TYPE message_role AS ENUM (
    'SYSTEM',
    'USER',
    'ASSISTANT'
);

-- ============================================================
-- USERS
-- ============================================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    email VARCHAR(320) NOT NULL,
    password_hash TEXT,

    first_name VARCHAR(100),
    last_name VARCHAR(100),
    username VARCHAR(50) UNIQUE,

    avatar_url TEXT,

    role user_role NOT NULL DEFAULT 'USER',
    status user_status NOT NULL DEFAULT 'ACTIVE',

    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    email_verified_at TIMESTAMPTZ,

    last_login_at TIMESTAMPTZ,

    timezone VARCHAR(100) DEFAULT 'UTC',
    locale VARCHAR(20) DEFAULT 'en',

    preferences JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_users_created_at ON users(created_at);
CREATE INDEX idx_users_email ON users(email);

-- ============================================================
-- SESSIONS
-- ============================================================

CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    token_hash TEXT NOT NULL UNIQUE,

    ip_address INET,
    user_agent TEXT,

    expires_at TIMESTAMPTZ NOT NULL,
    last_activity_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);

-- ============================================================
-- PLANS
-- ============================================================

CREATE TABLE plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description TEXT,

    price_cents INTEGER NOT NULL DEFAULT 0,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',

    billing_interval plan_interval NOT NULL DEFAULT 'MONTHLY',

    monthly_credits INTEGER NOT NULL DEFAULT 0,

    max_chat_requests INTEGER,
    max_image_generations INTEGER,
    max_video_generations INTEGER,
    max_code_requests INTEGER,

    max_storage_bytes BIGINT,

    priority_support BOOLEAN NOT NULL DEFAULT FALSE,

    is_public BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    sort_order INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT plans_price_positive
        CHECK (price_cents >= 0),

    CONSTRAINT plans_credits_positive
        CHECK (monthly_credits >= 0)
);

-- ============================================================
-- SUBSCRIPTIONS
-- ============================================================

CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    plan_id UUID NOT NULL
        REFERENCES plans(id),

    status subscription_status NOT NULL DEFAULT 'ACTIVE',

    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,

    canceled_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,

    external_customer_id VARCHAR(255),
    external_subscription_id VARCHAR(255),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_user_id
    ON subscriptions(user_id);

CREATE INDEX idx_subscriptions_status
    ON subscriptions(status);

CREATE INDEX idx_subscriptions_period_end
    ON subscriptions(current_period_end);

-- ============================================================
-- CREDIT BALANCES
-- ============================================================

CREATE TABLE credit_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL UNIQUE
        REFERENCES users(id)
        ON DELETE CASCADE,

    balance INTEGER NOT NULL DEFAULT 0,
    lifetime_credits_earned BIGINT NOT NULL DEFAULT 0,
    lifetime_credits_used BIGINT NOT NULL DEFAULT 0,

    monthly_allocation INTEGER NOT NULL DEFAULT 0,

    last_reset_at TIMESTAMPTZ,
    next_reset_at TIMESTAMPTZ,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT credit_balance_non_negative
        CHECK (balance >= 0)
);

-- ============================================================
-- CREDIT TRANSACTIONS
-- ============================================================

CREATE TABLE credit_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    amount INTEGER NOT NULL,

    type credit_transaction_type NOT NULL,

    balance_before INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,

    reference_type VARCHAR(50),
    reference_id UUID,

    description TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_credit_transactions_user_id
    ON credit_transactions(user_id);

CREATE INDEX idx_credit_transactions_created_at
    ON credit_transactions(created_at);

CREATE INDEX idx_credit_transactions_reference
    ON credit_transactions(reference_type, reference_id);

-- ============================================================
-- AI PROVIDERS
-- ============================================================

CREATE TABLE ai_providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,

    provider_type ai_provider_type NOT NULL,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- AI MODELS
-- ============================================================

CREATE TABLE ai_models (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    provider_id UUID NOT NULL
        REFERENCES ai_providers(id)
        ON DELETE CASCADE,

    model_key VARCHAR(150) NOT NULL,
    display_name VARCHAR(150) NOT NULL,

    generation_type ai_generation_type NOT NULL,

    description TEXT,

    credit_cost INTEGER NOT NULL DEFAULT 1,

    max_tokens INTEGER,
    max_file_size_bytes BIGINT,

    configuration JSONB NOT NULL DEFAULT '{}'::jsonb,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(provider_id, model_key),

    CONSTRAINT ai_models_credit_cost_positive
        CHECK (credit_cost >= 0)
);

CREATE INDEX idx_ai_models_type
    ON ai_models(generation_type);

CREATE INDEX idx_ai_models_active
    ON ai_models(is_active);

-- ============================================================
-- PROJECTS
-- ============================================================

CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    name VARCHAR(150) NOT NULL,
    description TEXT,

    cover_url TEXT,

    is_archived BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_projects_user_id
    ON projects(user_id);

CREATE INDEX idx_projects_created_at
    ON projects(created_at);

-- ============================================================
-- CONVERSATIONS
-- ============================================================

CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    project_id UUID
        REFERENCES projects(id)
        ON DELETE SET NULL,

    title VARCHAR(255) NOT NULL DEFAULT 'New Conversation',

    model_id UUID
        REFERENCES ai_models(id)
        ON DELETE SET NULL,

    system_prompt TEXT,

    is_archived BOOLEAN NOT NULL DEFAULT FALSE,

    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_conversations_user_id
    ON conversations(user_id);

CREATE INDEX idx_conversations_project_id
    ON conversations(project_id);

CREATE INDEX idx_conversations_updated_at
    ON conversations(updated_at);

-- ============================================================
-- MESSAGES
-- ============================================================

CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    conversation_id UUID NOT NULL
        REFERENCES conversations(id)
        ON DELETE CASCADE,

    role message_role NOT NULL,

    content TEXT NOT NULL,

    model_id UUID
        REFERENCES ai_models(id)
        ON DELETE SET NULL,

    tokens_input INTEGER,
    tokens_output INTEGER,

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation_id
    ON messages(conversation_id);

CREATE INDEX idx_messages_created_at
    ON messages(created_at);

-- ============================================================
-- AI GENERATIONS
-- ============================================================

CREATE TABLE ai_generations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    project_id UUID
        REFERENCES projects(id)
        ON DELETE SET NULL,

    conversation_id UUID
        REFERENCES conversations(id)
        ON DELETE SET NULL,

    model_id UUID
        REFERENCES ai_models(id)
        ON DELETE SET NULL,

    generation_type ai_generation_type NOT NULL,

    provider_name VARCHAR(100),
    model_name VARCHAR(150),

    prompt TEXT,

    negative_prompt TEXT,

    status generation_status NOT NULL DEFAULT 'PENDING',

    credits_reserved INTEGER NOT NULL DEFAULT 0,
    credits_used INTEGER NOT NULL DEFAULT 0,

    input_tokens INTEGER,
    output_tokens INTEGER,

    request_parameters JSONB NOT NULL DEFAULT '{}'::jsonb,
    response_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    error_code VARCHAR(100),
    error_message TEXT,

    queued_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_generations_user_id
    ON ai_generations(user_id);

CREATE INDEX idx_ai_generations_project_id
    ON ai_generations(project_id);

CREATE INDEX idx_ai_generations_status
    ON ai_generations(status);

CREATE INDEX idx_ai_generations_type
    ON ai_generations(generation_type);

CREATE INDEX idx_ai_generations_created_at
    ON ai_generations(created_at);

-- ============================================================
-- AI JOBS
-- ============================================================

CREATE TABLE ai_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    generation_id UUID NOT NULL UNIQUE
        REFERENCES ai_generations(id)
        ON DELETE CASCADE,

    queue_name VARCHAR(100) NOT NULL,

    external_job_id VARCHAR(255),

    status job_status NOT NULL DEFAULT 'QUEUED',

    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,

    progress INTEGER NOT NULL DEFAULT 0,

    error_message TEXT,

    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ai_jobs_progress_range
        CHECK (progress >= 0 AND progress <= 100)
);

CREATE INDEX idx_ai_jobs_status
    ON ai_jobs(status);

CREATE INDEX idx_ai_jobs_queue
    ON ai_jobs(queue_name);

-- ============================================================
-- ASSETS
-- ============================================================

CREATE TABLE assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    project_id UUID
        REFERENCES projects(id)
        ON DELETE SET NULL,

    generation_id UUID
        REFERENCES ai_generations(id)
        ON DELETE SET NULL,

    type asset_type NOT NULL,

    name VARCHAR(255) NOT NULL,

    description TEXT,

    mime_type VARCHAR(100),

    file_size_bytes BIGINT,

    -- Cloudinary
    cloudinary_public_id VARCHAR(500),
    cloudinary_url TEXT,
    cloudinary_secure_url TEXT,
    cloudinary_resource_type VARCHAR(50),

    width INTEGER,
    height INTEGER,
    duration_seconds NUMERIC(12,3),

    visibility asset_visibility NOT NULL DEFAULT 'PRIVATE',

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_assets_user_id
    ON assets(user_id);

CREATE INDEX idx_assets_project_id
    ON assets(project_id);

CREATE INDEX idx_assets_generation_id
    ON assets(generation_id);

CREATE INDEX idx_assets_type
    ON assets(type);

CREATE INDEX idx_assets_created_at
    ON assets(created_at);

CREATE INDEX idx_assets_cloudinary_public_id
    ON assets(cloudinary_public_id);

-- ============================================================
-- USAGE LOGS
-- ============================================================

CREATE TABLE usage_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    generation_id UUID
        REFERENCES ai_generations(id)
        ON DELETE SET NULL,

    model_id UUID
        REFERENCES ai_models(id)
        ON DELETE SET NULL,

    generation_type ai_generation_type NOT NULL,

    provider VARCHAR(100),
    model VARCHAR(150),

    credits_used INTEGER NOT NULL DEFAULT 0,

    input_tokens INTEGER,
    output_tokens INTEGER,

    duration_ms BIGINT,

    status generation_status NOT NULL,

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_usage_logs_user_id
    ON usage_logs(user_id);

CREATE INDEX idx_usage_logs_generation_type
    ON usage_logs(generation_type);

CREATE INDEX idx_usage_logs_created_at
    ON usage_logs(created_at);

-- ============================================================
-- SYSTEM SETTINGS
-- ============================================================

CREATE TABLE system_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    key VARCHAR(150) NOT NULL UNIQUE,

    value JSONB NOT NULL,

    description TEXT,

    is_public BOOLEAN NOT NULL DEFAULT FALSE,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER plans_updated_at
BEFORE UPDATE ON plans
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER subscriptions_updated_at
BEFORE UPDATE ON subscriptions
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER credit_balances_updated_at
BEFORE UPDATE ON credit_balances
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER ai_providers_updated_at
BEFORE UPDATE ON ai_providers
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER ai_models_updated_at
BEFORE UPDATE ON ai_models
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER projects_updated_at
BEFORE UPDATE ON projects
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER conversations_updated_at
BEFORE UPDATE ON conversations
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER ai_generations_updated_at
BEFORE UPDATE ON ai_generations
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER ai_jobs_updated_at
BEFORE UPDATE ON ai_jobs
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER assets_updated_at
BEFORE UPDATE ON assets
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- DEFAULT PLANS
-- ============================================================

INSERT INTO plans (
    code,
    name,
    description,
    price_cents,
    currency,
    billing_interval,
    monthly_credits,
    max_chat_requests,
    max_image_generations,
    max_video_generations,
    max_code_requests,
    max_storage_bytes,
    priority_support,
    sort_order
)
VALUES

(
    'FREE',
    'Free',
    'Get started with essential AI tools.',
    0,
    'USD',
    'MONTHLY',
    100,
    100,
    20,
    2,
    50,
    1073741824,
    FALSE,
    1
),

(
    'PRO',
    'Pro',
    'For creators and developers who need more AI power.',
    999,
    'USD',
    'MONTHLY',
    1000,
    1000,
    200,
    20,
    500,
    10737418240,
    FALSE,
    2
),

(
    'PRO_PLUS',
    'Pro+',
    'Maximum AI capacity for advanced users.',
    2499,
    'USD',
    'MONTHLY',
    5000,
    5000,
    1000,
    100,
    2500,
    53687091200,
    TRUE,
    3
);

-- ============================================================
-- DEFAULT AI PROVIDERS
-- ============================================================

INSERT INTO ai_providers (
    code,
    name,
    provider_type
)
VALUES
(
    'NVIDIA_NIM',
    'NVIDIA NIM',
    'NVIDIA_NIM'
),
(
    'CLOUDINARY',
    'Cloudinary',
    'CLOUDINARY'
),
(
    'AGNES',
    'Agnes AI',
    'AGNES'
),
(
    'PUTER',
    'Puter',
    'PUTER'
),
(
    'MOCK',
    'Mock Provider',
    'MOCK'
);

-- ============================================================
-- DEFAULT AI MODELS
-- ============================================================

INSERT INTO ai_models (
    provider_id,
    model_key,
    display_name,
    generation_type,
    description,
    credit_cost,
    configuration,
    is_default
)
SELECT
    p.id,
    'black-forest-labs/flux.2-klein-4b',
    'FLUX.2 Klein 4B',
    'IMAGE',
    'Fast text-to-image via NVIDIA NIM (1024×1024).',
    5,
    '{"width":1024,"height":1024,"defaultSteps":4,"maxSteps":4,"credential":"direct"}'::jsonb,
    FALSE
FROM ai_providers p
WHERE p.code = 'NVIDIA_NIM'
ON CONFLICT (provider_id, model_key) DO NOTHING;

INSERT INTO ai_models (
    provider_id,
    model_key,
    display_name,
    generation_type,
    description,
    credit_cost,
    configuration,
    is_default
)
SELECT
    p.id,
    'black-forest-labs/flux-3-image-klein',
    'FLUX.3 Image Klein',
    'IMAGE',
    'Undistilled FLUX.3 Klein text-to-image via NVIDIA NIM (1024×1024, up to 50 steps).',
    8,
    '{"width":1024,"height":1024,"defaultSteps":50,"maxSteps":50,"defaultCfgScale":3.5,"maxCfgScale":20,"credential":"direct","mode":"t2i"}'::jsonb,
    FALSE
FROM ai_providers p
WHERE p.code = 'NVIDIA_NIM'
ON CONFLICT (provider_id, model_key) DO NOTHING;

INSERT INTO ai_models (
    provider_id, model_key, display_name, generation_type,
    description, credit_cost, configuration, is_default
)
SELECT
    p.id, 'cloudinary/flux-2-flash', 'FLUX.2 Flash', 'IMAGE',
    'Text-to-image via Cloudinary FLUX.2 Flash.',
    1, '{"credential":"server"}'::jsonb, TRUE
FROM ai_providers p
WHERE p.code = 'CLOUDINARY'
ON CONFLICT (provider_id, model_key) DO NOTHING;

INSERT INTO ai_models (
    provider_id,
    model_key,
    display_name,
    generation_type,
    description,
    credit_cost,
    configuration,
    is_default
)
SELECT
    p.id,
    'qwen-image',
    'Qwen-Image',
    'IMAGE',
    'Text-to-image via NVIDIA NIM (direct API key, 1024×1024).',
    6,
    '{"width":1024,"height":1024,"defaultSteps":30,"credential":"direct"}'::jsonb,
    FALSE
FROM ai_providers p
WHERE p.code = 'NVIDIA_NIM'
ON CONFLICT (provider_id, model_key) DO NOTHING;

INSERT INTO ai_models (
    provider_id,
    model_key,
    display_name,
    generation_type,
    description,
    credit_cost,
    configuration,
    is_default
)
SELECT
    p.id,
    'qwen-image-edit-nvpcb-ovsl2sl',
    'Qwen Image Edit (NVPCB OVSL2SL)',
    'IMAGE',
    'Image-to-image via NVIDIA NIM: Omniverse synthetic PCB solder-light → NVPCB photographic style (~512×512). Requires sourceImageBase64.',
    8,
    '{"width":512,"height":512,"defaultSteps":30,"defaultCfgScale":4,"credential":"direct","requiresSourceImage":true}'::jsonb,
    FALSE
FROM ai_providers p
WHERE p.code = 'NVIDIA_NIM'
ON CONFLICT (provider_id, model_key) DO NOTHING;

INSERT INTO ai_models (
    provider_id,
    model_key,
    display_name,
    generation_type,
    description,
    credit_cost,
    configuration,
    is_default
)
SELECT
    p.id,
    'stabilityai/stable-diffusion-3.5-large',
    'Stable Diffusion 3.5 Large',
    'IMAGE',
    'Text-to-image via NVIDIA NIM (base mode, 1024×1024).',
    7,
    '{"width":1024,"height":1024,"defaultSteps":30,"credential":"direct","mode":"base"}'::jsonb,
    FALSE
FROM ai_providers p
WHERE p.code = 'NVIDIA_NIM'
ON CONFLICT (provider_id, model_key) DO NOTHING;

INSERT INTO ai_models (
    provider_id,
    model_key,
    display_name,
    generation_type,
    description,
    credit_cost,
    configuration,
    is_default
)
SELECT
    p.id,
    'puter',
    'Puter',
    'IMAGE',
    'Default Puter text-to-image. Generated in the browser, then stored here.',
    0,
    '{"client":"puter"}'::jsonb,
    FALSE
FROM ai_providers p
WHERE p.code = 'PUTER'
ON CONFLICT (provider_id, model_key) DO NOTHING;

INSERT INTO ai_models (
    provider_id,
    model_key,
    display_name,
    generation_type,
    description,
    credit_cost,
    configuration,
    is_default
)
SELECT
    p.id,
    'agnes-video-2.5-flash',
    'Agnes Video 2.5 Flash',
    'VIDEO',
    'Free text, keyframe, and image-reference video via Agnes AI. 720P only.',
    0,
    '{
      "defaultMode":"text",
      "defaultSeconds":"5",
      "defaultSize":"720P",
      "defaultAspectRatio":"16:9",
      "minSeconds":4,
      "maxSeconds":12,
      "modes":["text","keyframe","reference"],
      "sizes":["720P"],
      "aspectRatios":["21:9","16:9","4:3","1:1","3:4","9:16"],
      "creditsPerSecond":{"720P":0}
    }'::jsonb,
    TRUE
FROM ai_providers p
WHERE p.code = 'AGNES'
ON CONFLICT (provider_id, model_key) DO NOTHING;

-- ============================================================
-- DEFAULT SYSTEM SETTINGS
-- ============================================================

INSERT INTO system_settings (
    key,
    value,
    description,
    is_public
)
VALUES
(
    'maintenance_mode',
    'false',
    'Enable or disable platform maintenance mode.',
    TRUE
),
(
    'default_free_credits',
    '100',
    'Credits granted to new free users.',
    FALSE
),
(
    'max_upload_size_mb',
    '100',
    'Maximum allowed upload size in MB.',
    TRUE
),
(
    'image_generation_enabled',
    'true',
    'Enable image generation.',
    TRUE
),
(
    'video_generation_enabled',
    'true',
    'Enable video generation.',
    TRUE
),
(
    'code_generation_enabled',
    'true',
    'Enable code generation.',
    TRUE
);

-- ============================================================
-- END
-- ============================================================
