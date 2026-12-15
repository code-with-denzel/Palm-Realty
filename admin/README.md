# Pam Realty Admin Dashboard

The admin dashboard uses Supabase Auth and the existing `profiles`, `properties`, `bookings`, `enquiries`, and `payments` tables.

## Access
1. Open `admin/admin.html` from the extracted project folder (or use your local web server).
2. Sign in with the email and password of the Supabase Auth user that has `profiles.role = 'admin'`.
3. Only users with the admin role can view the dashboard data. Other signed-in users are signed out and denied access.

## Connected features
- Live property list and property status updates.
- Add property as a draft.
- Live customer enquiries and status updates (`new`, `contacted`, `closed`).
- Live bookings and status updates.
- Live payment records and CSV exports.
- Dashboard counts and recent booking/enquiry activity.

## Notes
- The browser uses the Supabase publishable key in `../js/supabase.js`. Never put a Supabase secret/service-role key in frontend code.
- The public enquiry form inserts into `public.enquiries`. It stores the chosen service name in the message while the database category structure is kept compatible with the existing schema.
- Customer account directory, payment verification, business settings, interior project tracking, and advanced reporting are not implemented yet.
- Review and run `supabase/20261214_secure_profile_role_updates.sql` in the Supabase SQL Editor before allowing customer profile updates. It removes table-wide profile UPDATE permission and only grants updates to `full_name` and `phone`.
- Do not use client-side status changes as proof that a payment was received. Payment confirmation must be verified server-side by a trusted payment integration.
