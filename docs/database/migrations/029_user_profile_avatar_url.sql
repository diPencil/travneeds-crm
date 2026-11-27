-- Migration 029: Add avatar_url to user_profiles for custom user photo uploads
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS avatar_url MEDIUMTEXT NULL;
