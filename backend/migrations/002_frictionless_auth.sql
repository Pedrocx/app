-- Migration 002: Frictionless anonymous auth
-- Drops credential columns; users are now identified exclusively by UUID.
-- Run AFTER 001_init.sql.

BEGIN;

ALTER TABLE users
  DROP COLUMN IF EXISTS email,
  DROP COLUMN IF EXISTS password_hash;

COMMIT;
