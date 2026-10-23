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
