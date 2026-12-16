-- Pam Realty: read-only Supabase security audit.
-- This script does not create, alter, grant or revoke anything.
-- Run in the Supabase SQL Editor and review the returned policies before launch.

-- 1. Row Level Security status for the application's public tables.
SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('profiles', 'properties', 'property_images', 'bookings', 'enquiries', 'payments')
ORDER BY c.relname;

-- 2. Policies currently defined on those tables.
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual AS using_expression,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('profiles', 'properties', 'property_images', 'bookings', 'enquiries', 'payments')
ORDER BY tablename, policyname;

-- 3. Table-level and column-level grants for browser-facing roles.
SELECT
  grantee, table_name, NULL::text AS column_name, privilege_type
FROM information_schema.table_privileges
WHERE table_schema = 'public'
  AND table_name IN ('profiles', 'properties', 'property_images', 'bookings', 'enquiries', 'payments')
  AND grantee IN ('anon', 'authenticated')
UNION ALL
SELECT
  grantee, table_name, column_name, privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'public'
  AND table_name IN ('profiles', 'properties', 'property_images', 'bookings', 'enquiries', 'payments')
  AND grantee IN ('anon', 'authenticated')
ORDER BY table_name, grantee, column_name, privilege_type;

-- 4. Property image bucket configuration.
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'property-images';

-- 5. Storage object policies affecting property image uploads and reads.
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual AS using_expression,
  with_check
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
  AND (coalesce(qual, '') ILIKE '%property-images%' OR coalesce(with_check, '') ILIKE '%property-images%')
ORDER BY policyname;

-- 6. Admin helper functions, if present. Review definitions before relying on them.
SELECT
  p.proname AS function_name,
  pg_get_function_identity_arguments(p.oid) AS arguments,
  pg_get_functiondef(p.oid) AS definition
FROM pg_proc AS p
JOIN pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('is_admin');
