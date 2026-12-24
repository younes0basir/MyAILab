-- Run separately before 011 so PostgreSQL can commit the new enum value.
ALTER TYPE ai_provider_type ADD VALUE IF NOT EXISTS 'CLOUDINARY';
