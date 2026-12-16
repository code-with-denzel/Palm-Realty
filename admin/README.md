# Pam Realty Admin Dashboard

The dashboard uses Supabase Auth and the existing `profiles`, `properties`, `property_images`, `bookings`, `enquiries` and `payments` tables.

## Access
1. Open `admin/admin.html` through the site's web server.
2. Sign in with the email and password of a Supabase Auth user whose `public.profiles.role` is `admin`.
3. Accounts without the administrator role are signed out and denied dashboard access.

## Connected features
- View, search, edit and publish/archive property records.
- Add properties as drafts and upload JPG, PNG or WebP images to Supabase Storage.
- View and update enquiry statuses (`new`, `contacted`, `closed`).
- View and update booking statuses.
- View payment records and export bookings/payments to CSV.
- View dashboard counts and recent booking/enquiry activity.

## Not connected yet
- Customer account directory.
- M-Pesa/card payment initiation and trusted payment verification.
- Saving business settings or inviting administrators from the dashboard.
- Separate interior design project tracking.
- Advanced financial and occupancy analytics.
- Public customer booking creation and payment checkout.

## Security notes
- The browser uses the Supabase publishable key in `../js/supabase.js`. Never place a secret/service-role key in frontend code.
- The dashboard's profile-role check is an additional UI gate, not a replacement for Row Level Security. Verify RLS policies for every table and Storage bucket before launch.
- Do not treat a client-side booking status change or a payment row as proof that money was received. Payment confirmation must come from a trusted server-side integration or verified manual process.
- Public enquiry inserts use the existing `public.enquiries` schema. The chosen service is retained in the message while the database category remains compatible with the current constraint.
