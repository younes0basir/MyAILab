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
