# Pam Realty 254 — Admin Dashboard

This is a frontend-only admin dashboard prototype that matches the Modern Luxury theme.

## Run it
Open `admin.html` in a browser, or serve this folder using VS Code Live Server.

## Included
- Overview and sample KPI cards
- Property listing management preview, search and filters
- Booking table with temporary status updates
- Enquiry tracking with temporary status updates
- Customer directory
- Payment records preview
- Interior project overview
- Reports with CSV export
- Business settings preview
- Responsive sidebar and mobile layout

## Important
All data is demonstration data stored in browser JavaScript. It is not connected to Supabase, authentication, a payment provider, or the public website. Changes are temporary and reset on refresh. Do not use this prototype to manage real customer information or confirm payments.

## Next integration stage
1. Supabase schema for properties, bookings, customers, enquiries, payments and interior projects.
2. Supabase Auth with admin roles and Row Level Security.
3. Cloudflare Worker endpoints for secure operations.
4. Verified payment webhooks and database-level booking conflict protection.
5. Connect dashboard forms and tables to live records.
