# MEHANA OS 2027

Personal Life Operating System built with **React 18, Vite, TypeScript, Tailwind CSS, Radix UI, Motion, React Hook Form + Zod, Sonner, and Supabase**.

## Local Setup

1. Install dependencies:
   ```powershell
   npm.cmd install
   ```
2. Configure frontend environment variables:
   ```powershell
   Copy-Item .env.example .env.local
   ```
   Fill in **only** these two public client values from **Supabase Dashboard → Project Settings → API**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

   > **Security:** Never put `SUPABASE_SERVICE_ROLE_KEY` or `GROQ_API_KEY` in `.env.local` or any `VITE_*` variable.

3. Start the dev server:
   ```powershell
   npm.cmd run dev
   ```

## Applying Database Migrations (New Supabase Project)

Option A — Supabase CLI:
```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref YOUR_PROJECT_REF
npx.cmd supabase db push
```

Option B — Supabase SQL Editor (in exact order):
1. `supabase/migrations/20270101000001_enums_and_extensions.sql`
2. `supabase/migrations/20270101000002_core_tables.sql`
3. `supabase/migrations/20270101000003_triggers_and_functions.sql`
4. `supabase/migrations/20270101000004_rls_and_storage.sql`

Configure Auth redirect URLs in **Supabase Dashboard → Authentication → URL Configuration**:
- Site URL: `http://localhost:5173`
- Redirect URL: `http://localhost:5173/reset-password`

## Build & Type Check

```powershell
npm.cmd run lint
npm.cmd run build
```

## Phase Status

- **Phase 1:** Architecture review & database design — complete.
- **Phase 2:** Foundation, migrations, RLS, Storage policies, Auth, AppShell, and route placeholders — implemented locally (pending live Supabase project connection).
- **Phase 3–7:** Goals, Tasks/Calendar, Habits, Learning Journal, Growth Analytics, Groq AI Coach & Floating Chat (`ai-coach`), PWA installability, and motivational notifications — implemented.

## AI Coach Deployment (Groq)

```powershell
npx.cmd supabase secrets set GROQ_API_KEY="gsk_YOUR_KEY"
npx.cmd supabase functions deploy ai-coach
```
