# Lizzie Makanja — site (static UI + Supabase backend)

No Node server needed: the pages talk directly to Supabase (database + login).
Security is enforced by Row Level Security in `schema.sql`.

## Setup
1. Create a free project at https://supabase.com
2. **SQL Editor** → paste all of `schema.sql` → Run
3. **Project Settings → API** → copy *Project URL* and *anon public key* into `config.js`
   (never use the `service_role` key in this site)
4. **Authentication → URL Configuration** → add your Live Server address
   (e.g. `http://127.0.0.1:5500/**`) to *Redirect URLs*
5. Right-click `index.html` → **Open with Live Server**
6. Sign in → Sign up with Lizzie's email, then confirm the email Supabase sends
7. In the SQL Editor run the commented `insert into public.admins …` line at the bottom of
   `schema.sql` with her email → she is now the admin
8. Sign in again → a **Dashboard** link appears in the menu (`admin.html`)

## Dashboard (admin only)
Write or upload `.txt` / `.md` / `.docx`, edit, and delete writings.
Everyone else can only read. This is enforced by the database, not just the UI.

## Optional: Google sign-in
Supabase → Authentication → Providers → Google (needs a Google OAuth client ID/secret).
