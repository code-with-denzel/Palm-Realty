# Pam Realty — Property, Hospitality & Travel Platform

A static public website with a Supabase-backed property catalogue, enquiry form and administrator dashboard.

## Public pages
- `index.html` — homepage and featured published properties
- `properties.html` — published property catalogue with type and location filters
- `property-details.html` — property details resolved by the property's public slug
- `bnb.html`, `rentals.html` — accommodation and rental services
- `tours-travel.html`, `airport-transfers.html` — travel and transport enquiries
- `interior-design.html`, `property-management.html` — additional services
- `about.html`, `contact.html` — company information and enquiry form
- `reset-password.html` — Supabase administrator password recovery
- `admin/admin.html` — administrator dashboard

## Run locally
1. Extract the ZIP completely.
2. Open the project folder in VS Code.
3. Start a local web server (VS Code Live Server is suitable).
4. Open the local site URL. The administrator dashboard is at `/admin/admin.html`.

Do not open the pages directly as `file://` URLs; Supabase authentication and browser requests require a web origin.

## Supabase integration
- `js/supabase.js` creates one browser client using the project's publishable key.
- The public homepage and catalogue read published rows from `public.properties` and associated rows from `public.property_images`.
- Property details are looked up using the `slug` query parameter.
- The public contact form inserts requests into `public.enquiries`.
- The admin dashboard uses Supabase Auth and checks that the signed-in user's `public.profiles.role` is `admin`.
- The dashboard reads and manages properties, enquiries and bookings, and reads/exports payment records.
- Property photos upload to the `property-images` Storage bucket and are referenced from `public.property_images`.

The browser must use only a Supabase publishable key. Never expose a secret/service-role key, database password or private credentials in frontend files.

## Security and operational requirements
- Frontend role checks are not a security boundary. Confirm that RLS policies protect every table and Storage object, including all admin operations, before launch.
- Public users should only be able to read published properties and their images, and submit permitted enquiries.
- Payment status must only be treated as successful after trusted server-side provider verification. The dashboard does not perform M-Pesa or card verification.
- Public enquiries are requests, not confirmed bookings. The current public site does not create accommodation bookings or process payments.
- Run `supabase/20261214_secure_profile_role_updates.sql` in Supabase SQL Editor only after reviewing its effect on the current profile permissions.
- `supabase/20261214_enquiry_type_notes.sql` documents the existing enquiry-category compatibility approach; it does not alter the database.
- `supabase/20261216_read_only_security_audit.sql` reports current RLS, grants, Storage bucket and policy configuration without changing anything.

## Before launch
- Add verified property inventory, photographs, prices and availability.
- Confirm the business email, phone/WhatsApp, physical address and operating hours.
- Supply and review service terms, cancellation/refund rules and a privacy policy.
- Confirm Supabase RLS policies and Storage bucket policies against the live project.
- Implement a trusted booking and payment workflow before advertising instant reservations or online payments.
