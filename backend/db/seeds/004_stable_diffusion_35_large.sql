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
