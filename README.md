# Pam Realty — Property, Hospitality & Travel Platform

## Included pages
- `index.html` — homepage
- `properties.html`, `property-details.html` — property catalogue and detail layout
- `bnb.html`, `rentals.html` — accommodation and rental services
- `tours-travel.html` — tours and travel enquiries
- `airport-transfers.html` — airport transfers and local transport enquiries
- `interior-design.html`, `property-management.html` — additional services
- `about.html`, `contact.html` — company information and contact enquiry form
- `admin/admin.html` — Supabase-backed admin dashboard

## Run locally
1. Extract the ZIP completely.
2. Open the extracted project folder in VS Code.
3. Start a local server with Live Server (recommended) or another static web server.
4. Open the local site URL. The admin dashboard is at `/admin/admin.html`.

## Supabase setup
- `js/supabase.js` contains the project URL and browser-safe publishable key.
- The public contact form submits requests to `public.enquiries`.
- The admin dashboard signs in through Supabase Auth and checks that the signed-in user's `public.profiles.role` is `admin`.
- Property, booking, enquiry and payment records are loaded from the existing database tables.
- Run `supabase/20261214_secure_profile_role_updates.sql` in Supabase SQL Editor to prevent users from changing their own role through the Data API.
- `supabase/20261214_enquiry_type_notes.sql` documents how the new travel service types are temporarily stored without changing the existing database type/constraint.

## Important operational notes
- Use only a Supabase publishable key in browser code. Never expose a secret/service-role key or database password.
- Public enquiries are requests, not confirmed bookings. Staff must confirm availability and arrangements directly.
- Payment status must only be marked successful after trusted server-side provider verification.
- Property images, verified inventory, prices, business contact details, service terms and privacy policy still need to be supplied/confirmed before launch.
- The customer directory, payment provider integration, business settings, interior project workflow and advanced analytics remain future tasks.
