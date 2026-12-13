# Putting Ventures HQ online

This gives the app a permanent web address (like `ventures-hq.vercel.app`) that works on your
phone and laptop without running anything on your computer. It takes about 20 minutes and uses
two free services:

- **GitHub** keeps a private copy of the code.
- **Vercel** runs the app from that copy, and updates it automatically whenever the code changes.

Your data stays in Supabase, where it already is. Nothing about your data changes.

> You never need to paste a password or secret key into chat. Everything below happens in your
> own browser.

---

## Step 1: Create a GitHub account and a private repository

1. Go to **github.com** and sign up (free). Verify your email.
2. Click the **+** (top right), then **New repository**.
3. Name: `ventures-hq`. Choose **Private**. Leave “Add a README” **unticked**, and don't add a
   .gitignore or licence (the project already has them).
4. Click **Create repository**. Leave that page open: it shows your repository's address, like
   `https://github.com/YOUR-NAME/ventures-hq.git`.

## Step 2: Send the code to GitHub

In the project folder, open a terminal (in VS Code: **Terminal → New Terminal**) and run these,
replacing `YOUR-NAME` with your GitHub username:

```powershell
git remote add origin https://github.com/YOUR-NAME/ventures-hq.git
```

```powershell
git push -u origin main
```

A browser window will ask you to sign in to GitHub and authorise **Git Credential Manager**.
That's the secure way to connect, so you never type a password in the terminal. When it finishes,
refresh the GitHub page and you'll see the project files.

`.env.local` (your Supabase keys) is **not** uploaded; the project is set up to keep it on your
computer only.

## Step 3: Create the app on Vercel

1. Go to **vercel.com**, click **Sign Up**, choose the **Hobby** (free) plan, and **Continue with GitHub**.
2. Click **Add New… → Project**. Find `ventures-hq` and click **Import**
   (if it isn't listed, click “Adjust GitHub App permissions” and allow access to that repository).
3. Vercel recognises it as Next.js automatically. Before deploying, open **Environment Variables**
   and add the same two values that are in your `.env.local` file
   (open that file in Notepad to copy them):

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | your Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | your Supabase anon / publishable key |

   These are the public connection values. They're designed to be used in a browser, and your
   data is protected by sign-in plus the database security rules. Never add the
   `service_role` / secret key anywhere.
4. Click **Deploy** and wait 1–3 minutes. You'll get an address like `ventures-hq-abc.vercel.app`.
   (You can pick a nicer one under **Settings → Domains**, e.g. `ventures-hq-yourname.vercel.app`.)

## Step 4: Tell Supabase the new address

1. In Supabase: **Authentication → URL Configuration**.
2. Set **Site URL** to your Vercel address, e.g. `https://ventures-hq-abc.vercel.app`.
3. Under **Redirect URLs**, add the same address followed by `/**`, then save.

## Step 5: Sign in and install it

1. Open your Vercel address and sign in with your usual email and password. All your data is there.
2. **Install it:**
   - **Android (Chrome):** menu ⋮ → **Install app**.
   - **iPhone/iPad:** open it in **Safari** → **Share** → **Add to Home Screen**.
   - **Laptop (Chrome/Edge):** click the install icon at the right of the address bar,
     or go to **Settings → Install the app** inside Ventures HQ.
3. **Reminders:** on each device, open **Settings → Reminders**, choose a time and turn them on.
   On iPhone, do this from the installed app (iOS 16.4 or later).

---

## Afterwards

- **Updates are automatic.** Whenever new code is pushed to GitHub (`git push`), Vercel rebuilds
  and the live app updates within a few minutes. The installed app picks it up the next time it opens.
- **Backups.** Once a month, go to **Settings → Your data → Download backup** and keep the file
  somewhere safe (Google Drive, OneDrive). The app shows when you last did it. **Restore** only ever
  adds missing records back; it never overwrites anything.
- **Supabase free plan pauses idle projects.** If the app isn't used for about a week, Supabase may
  pause the project and email you. Your data is kept; open the Supabase dashboard and click
  **Restore project**. Using the app regularly prevents this.
- **Local development still works.** `npm run dev` on your computer runs the same app at
  http://localhost:3000, connected to the same data.
