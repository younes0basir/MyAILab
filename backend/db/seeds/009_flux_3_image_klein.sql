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
    'black-forest-labs/flux-3-image-klein',
    'FLUX.3 Image Klein',
    'IMAGE',
    'Undistilled FLUX.3 Klein text-to-image via NVIDIA NIM (1024×1024, up to 50 steps).',
    8,
    '{"width":1024,"height":1024,"defaultSteps":50,"maxSteps":50,"defaultCfgScale":3.5,"maxCfgScale":20,"credential":"direct","mode":"t2i"}'::jsonb,
    TRUE
FROM ai_providers p
WHERE p.code = 'NVIDIA_NIM'
ON CONFLICT (provider_id, model_key) DO UPDATE
SET is_default = TRUE;

UPDATE ai_models
SET is_default = FALSE
WHERE generation_type = 'IMAGE'
  AND model_key <> 'black-forest-labs/flux-3-image-klein';
