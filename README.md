<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/42c8edfb-6ae8-41d6-9136-6cb7894791e4

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the server and Supabase values in [.env.local](.env.local). Required values:
   - `GROQ_API_KEY` (or `GEMINI_API_KEY`) for the chatbot server
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY` (the browser-safe anon/publishable key, never a service-role key)
3. Run the app:
   `npm run dev`

The development command starts the single Express/Vite application at
`http://localhost:3000`. Do not set a second `PORT` value for the frontend or
authentication pages; all routes are served by this same process and origin.

### Supabase setup

In the Supabase dashboard, enable Email provider authentication and configure the
site URL and redirect URL for the local app (`http://localhost:3000`). Email
confirmation can remain enabled; newly registered users will be asked to confirm
their email before signing in. AURA CARE stores the display name in Supabase
Auth user metadata and does not store passwords or require a profile table.

Managed check-ins are persisted by the migration at
`supabase/migrations/20260921_managed_check_ins.sql`. Apply it in the Supabase
SQL editor, configure counselor/support-staff roles in Supabase Auth
`app_metadata.role`, and run the `public.process_managed_checkins()` function
from a trusted scheduled job (for example Supabase Cron) to transition due and
missed occurrences. The browser does not claim to provide background push
notifications; reminders currently appear in the in-app notification drawer.
