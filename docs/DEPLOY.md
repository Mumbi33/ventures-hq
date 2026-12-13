# Putting Ventures HQ online

This gives the app a permanent web address (like `ventures-hq.netlify.app`) that works on your
phone and laptop without running anything on your computer. It uses two free services:

- **GitHub** keeps a private copy of the code.
- **Netlify** runs the app from that copy, and updates it automatically whenever the code changes.

Your data stays in Supabase, where it already is. Nothing about your data changes.

> **Why Netlify and not Vercel?** Some internet providers can't reach Vercel at all, which would
> mean the app only works on certain connections. Netlify loads on all of them.

> You never need to paste a password or secret key into chat. Everything below happens in your
> own browser.

---

## Step 1: GitHub repository ✅ done

Your code is in the private repository `ventures-hq` on your GitHub account.

## Step 2: Send the code to GitHub ✅ done

Whenever there are new changes, they go up with this command, run in the project folder:

```powershell
git push
```

`.env.local` (your Supabase keys) is never uploaded; the project keeps it on your computer only.

## Step 3: Create the site on Netlify

1. Go to **app.netlify.com** and click **Sign up**. Choose **Sign up with GitHub** and authorise
   Netlify. If asked about a plan, pick the free one (called **Free** or **Starter**). If it asks
   what you're working on, any answer is fine.
2. Click **Add new project** (it may say **Add new site**), then **Import an existing project**.
3. Choose **GitHub**. A GitHub window asks which repositories Netlify may see: choose
   **Only select repositories**, pick `ventures-hq`, then **Install** / **Save**.
4. Back on Netlify, click `ventures-hq`.
5. **Project name:** type something like `ventures-hq-mumbi` (this becomes your web address,
   `ventures-hq-mumbi.netlify.app`; it must be unique, so add letters if it's taken).
6. **Build settings** are filled in from the project automatically: build command `npm run build`,
   publish directory `.next`. Leave them as they are.
7. **Environment variables:** click **Add environment variables** (or **Add variables → Add a single
   variable**) and add these two, copying the values from your `.env.local` file
   (open it in Notepad):

   | Key | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | your Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | your Supabase anon / publishable key |

   These are the public connection values. They're designed to be used in a browser, and your data
   is protected by sign-in plus the database security rules. If Netlify offers to mark them
   "secret", leave that **off**: the app needs them in the browser, and Netlify's secret scanning can
   stop the build if they're marked secret. Never add the `service_role` / secret key anywhere.
8. Click **Deploy**. The first build takes 2–5 minutes; you can watch it under **Deploys**.
   When it says **Published**, click the address at the top of the page.

> If the build fails, open the failed deploy, scroll to the red lines near the end of the log,
> and send them to Claude in chat (they contain no secrets).
>
> Forgot the environment variables, or changed them later? Add them under **Project configuration →
> Environment variables**, then **Deploys → Trigger deploy → Deploy project** so the app picks them up.

## Step 4: Tell Supabase the new address

1. In Supabase: **Authentication → URL Configuration**.
2. Set **Site URL** to your Netlify address, e.g. `https://ventures-hq-mumbi.netlify.app`.
3. Under **Redirect URLs**, add the same address followed by `/**`, then save.

## Step 5: Sign in and install it

1. Open your Netlify address and sign in with your usual email and password. All your data is there.
2. **Install it:**
   - **Android (Chrome):** menu ⋮ → **Install app**.
   - **iPhone/iPad:** open it in **Safari** → **Share** → **Add to Home Screen**.
   - **Laptop (Chrome/Edge):** click the install icon at the right of the address bar,
     or go to **Settings → Install the app** inside Ventures HQ.
3. **Reminders:** on each device, open **Settings → Reminders**, choose a time and turn them on.
   On iPhone, do this from the installed app (iOS 16.4 or later).

---

## Afterwards

- **Updates are automatic.** Whenever new code is pushed to GitHub (`git push`), Netlify rebuilds
  and the live app updates within a few minutes. The installed app picks it up the next time it opens.
- **Free plan limits** are far above what a personal app uses. Netlify emails you if a limit is ever close.
- **Backups.** Once a month, go to **Settings → Your data → Download backup** and keep the file
  somewhere safe (Google Drive, OneDrive). The app shows when you last did it. **Restore** only ever
  adds missing records back; it never overwrites anything.
- **Supabase free plan pauses idle projects.** If the app isn't used for about a week, Supabase may
  pause the project and email you. Your data is kept; open the Supabase dashboard and click
  **Restore project**. Using the app regularly prevents this.
- **Local development still works.** `npm run dev` on your computer runs the same app at
  http://localhost:3000, connected to the same data.
