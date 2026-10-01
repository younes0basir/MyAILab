-- Run against an existing MyAILab database (safe to re-run).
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
    '{"width":1024,"height":1024,"defaultSteps":4,"maxSteps":4}'::jsonb,
    TRUE
FROM ai_providers p
WHERE p.code = 'NVIDIA_NIM'
ON CONFLICT (provider_id, model_key) DO NOTHING;
