-- Safe to rerun on existing databases.
INSERT INTO ai_providers (code, name, provider_type)
VALUES ('CLOUDINARY', 'Cloudinary', 'CLOUDINARY')
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, is_active = TRUE;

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
ON CONFLICT (provider_id, model_key) DO UPDATE
SET display_name = EXCLUDED.display_name,
    credit_cost = EXCLUDED.credit_cost,
    configuration = EXCLUDED.configuration,
    is_active = TRUE,
    is_default = TRUE;

UPDATE ai_models
SET is_default = FALSE
WHERE generation_type = 'IMAGE'
  AND model_key <> 'cloudinary/flux-2-flash';
