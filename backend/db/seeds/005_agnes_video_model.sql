-- Run against an existing MyAILab database (safe to re-run).
UPDATE ai_models
SET is_active = FALSE,
    is_default = FALSE,
    updated_at = NOW()
WHERE model_key = 'agnes-video-2.5';

INSERT INTO ai_providers (
    code,
    name,
    provider_type
)
VALUES (
    'AGNES',
    'Agnes AI',
    'AGNES'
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
