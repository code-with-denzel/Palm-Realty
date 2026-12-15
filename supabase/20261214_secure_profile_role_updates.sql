-- Pam Realty security hardening
-- Prevent signed-in users from changing their own profiles.role through the Data API.
-- Admin role assignments should be performed manually by a trusted project owner in SQL Editor.

REVOKE UPDATE ON TABLE public.profiles FROM authenticated;
GRANT UPDATE (full_name, phone) ON TABLE public.profiles TO authenticated;

-- Verify the remaining column-level update permissions:
SELECT grantee, table_name, column_name, privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'public'
  AND table_name = 'profiles'
  AND grantee = 'authenticated'
ORDER BY column_name;
