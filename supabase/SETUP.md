# Supabase account setup

The public site and guest WhatsApp checkout remain usable without Supabase. Sign-up, account history, saved favourites, customer reservations, and the admin dashboard stay disabled until a project is configured.

1. Create a Supabase project and enable email/password sign-up in Authentication.
2. To offer Google sign-in and sign-up, create a Google OAuth web client. In Supabase Authentication → Sign In / Providers → Google, enable Google and enter its client ID and client secret. Add the Supabase callback URL shown on that provider page (usually `https://<project-ref>.supabase.co/auth/v1/callback`) as an authorized redirect URI in Google Cloud. Keep the Google client secret in Supabase; it does not belong in this repository.
3. Run `migrations/20261217090000_accounts_and_dashboards.sql` in the project's SQL Editor.
4. Copy the project's Project URL and public anon/publishable key into `supabase-config.js`. Never put a `service_role` key, database password, or other secret in browser code.
5. Configure the Supabase site's Site URL and redirect allow-list for the deployed domain and local development URL.
6. Create the initial administrator through the public account sign-up page, verify that email, then run the commented one-time role-promotion query at the end of the migration in the Supabase SQL Editor. Replace `ADMIN_EMAIL_HERE` with that exact verified email. Only the project owner should run this query.
7. All later public sign-ups, including first-time Google sign-ins, receive the `customer` role automatically. The client cannot change a user's role; database Row Level Security protects profiles, orders, reservations, favorites, and admin-only operations.

Authenticated checkout records an order through the `place_order` database function, which calculates prices from the database catalog, and then opens WhatsApp with the order reference. Guest checkout continues directly to WhatsApp without saving account history. Customers can edit their own profile, manage favourites, review saved orders, and request reservations; requests remain pending until the 3eFs team responds. Super-admins can review orders, reservations, and customer profiles and update order/reservation status.

The Supabase project URL and anon key are public client configuration. Row Level Security is the access-control boundary. Do not disable RLS or expose a service-role key.
