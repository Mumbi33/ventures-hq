# Setting up 2027 Ventures HQ

These are the steps that need **you**: they involve your own accounts. None of them
ask you to share a password or secret key with anyone, including Claude.

You'll need about 15 minutes.

---

## 1. Create a Supabase project

1. Go to <https://supabase.com/dashboard> and sign in.
2. Click **New project**.
3. Fill in:
   - **Name:** `ventures-hq` (any name works)
   - **Database password:** click *Generate a password* and save it in your password manager.
     The app never needs it — it's only for direct database access.
   - **Region:** pick the one closest to you (for Zambia, `South Africa (Cape Town)` or `Central EU (Frankfurt)`).
4. Click **Create new project** and wait 1–2 minutes for it to finish.

## 2. Copy the two public connection values into `.env.local`

1. In your project, click **Project Settings** (gear icon) → **API**
   (or click the **Connect** button at the top → **App Frameworks** → Next.js).
2. You need two values:
   - **Project URL** — looks like `https://abcdefgh.supabase.co`
   - **anon / publishable key** — a long string labelled `anon` `public` (or starting `sb_publishable_`)
3. In the project folder, copy `.env.example` to a new file named `.env.local`:

   ```powershell
   Copy-Item .env.example .env.local
   ```

4. Open `.env.local` in a text editor and replace the two placeholder values.

> **Safe to use in the browser?** Yes. These two values are designed to be public.
> Your data is protected by Row Level Security rules in the database (every row can only
> be read or changed by the account that owns it).
>
> **Never** put the `service_role` / `secret` key in this file or anywhere in the app.

`.env.local` is listed in `.gitignore`, so it will never be committed to GitHub.

## 3. Create the database tables

1. In Supabase, open **SQL Editor** (left sidebar) → **New query**.
2. Open `supabase/migrations/20261212000000_initial_schema.sql` from this project,
   copy **all** of it, paste it into the editor and click **Run**. You should see *Success. No rows returned*.
3. Do the same with `supabase/migrations/20261212000100_seed_quotes.sql` (the daily quotes).

Both files are safe to run more than once — they never delete or overwrite existing data.

> **Later updates:** each new phase may add a file to `supabase/migrations/`. Run any new file the
> same way, oldest first (the file names start with the date). Phase 2 added
> `20261213000000_goal_current_value.sql`; Phase 3 added `20261214000000_phase3_metrics.sql`
> (it creates the `user_settings` table, so **Run and enable RLS** is fine). These files only *add* things.
>
> When the editor offers **Run and enable RLS**, that is safe for files that create tables. For files
> that only add rows or columns, choose **Run without RLS**: the helper can misread ordinary text as a table name.

## 4. Create your login (and close the door to everyone else)

Because this is a private app for you alone, you create your account directly in Supabase
rather than through a public sign-up page.

1. Supabase → **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter your email and a strong password (save it in your password manager).
   Tick **Auto Confirm User**. Click **Create user**.
3. Supabase → **Authentication** → **Sign In / Providers** (may be called *Providers* or *Settings*):
   turn **off** *Allow new users to sign up*. This means nobody else can create an account,
   even if they find your app's address.

## 5. Run the app

```powershell
npm run dev
```

Open <http://localhost:3000> and sign in with the email and password from step 4.
The first time you sign in, your four ventures and their growth pillars are created automatically.

---

### Trying it without Supabase

On the sign-in page, **Explore with sample data** opens Preview mode. It uses clearly-labelled
sample data held only in your browser tab; nothing is saved and no account is needed.

### Troubleshooting

| What you see | What it means |
|---|---|
| "Connect your database" on the sign-in page | `.env.local` is missing or still has placeholder values. Restart `npm run dev` after editing it. |
| "We couldn't load your workspace" mentioning a table | Step 3 hasn't been run (or only partly). Run both SQL files again. |
| "That email and password don't match" | Check the user in Authentication → Users; reset the password there if needed. |
