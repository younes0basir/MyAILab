UPDATE ai_models
SET
    configuration = jsonb_set(configuration, '{credential}', '"direct"', true),
    description = 'Text-to-image via NVIDIA NIM (direct API key, 1024×1024).'
WHERE model_key = 'qwen-image';
