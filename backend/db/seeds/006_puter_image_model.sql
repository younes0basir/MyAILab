-- Run against an existing MyAILab database (safe to re-run).
-- ALTER TYPE must commit before the new value is used, so run this file with autocommit.
ALTER TYPE ai_provider_type ADD VALUE IF NOT EXISTS 'PUTER';

INSERT INTO ai_providers (
    code,
    name,
    provider_type
)
VALUES (
    'PUTER',
    'Puter',
    'PUTER'
)
ON CONFLICT (code) DO NOTHING;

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
