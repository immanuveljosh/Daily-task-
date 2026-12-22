# Rulebook, a trading journal

Log your trades, answer three questions a day, and track your discipline score by day, month and year.

- **Supabase** keeps the accounts, the database and the screenshots.
- **Vercel** hosts the website and the admin server functions.
- **Google Sheets** (optional) gets a one-way copy for the admin.

## Set it up, step by step

You need free accounts at [supabase.com](https://supabase.com), [github.com](https://github.com) and
[vercel.com](https://vercel.com), and [Node.js](https://nodejs.org) 22.12 or newer on your computer.
Menu names can change a little over time.

### 1. Create the Supabase project

1. In Supabase, choose **New project**. Pick a name, a strong database password and a region near you
   (for India: Mumbai). Wait until it is ready.
2. Open **Settings > API Keys** and copy these three values to a safe place:

| Value | Where | Looks like |
|---|---|---|
| Project URL | the **Connect** button at the top | `https://abcd.supabase.co` |
| Publishable key | API Keys | `sb_publishable_...` |
| Secret key | API Keys | `sb_secret_...` |

The secret key can read and change everything. Never share it or put it in the website code.

### 2. Run the SQL

Open **SQL Editor** in Supabase. For each file below, in this order: open it on your computer, copy all of it,
paste it into a new query and press **Run**. Each should say "Success". Run each file only once.

1. `supabase/migrations/20261222000001_tables.sql`
2. `supabase/migrations/20261222000002_security.sql`
3. `supabase/migrations/20261222000003_storage.sql`

If Supabase warns about row level security after file 1, continue: file 2 turns it on.

### 3. Try it on your computer

1. Copy `.env.example` and name the copy `.env.local`.
2. Fill in the first three values from step 1. Leave the Google ones empty for now.
3. In Supabase, open **Authentication > URL Configuration**:
   - **Site URL**: `http://localhost:5173`
   - **Redirect URLs**: add `http://localhost:5173/**`
4. In a terminal in this folder, run:

```bash
npm install
npm run dev
```

Open http://localhost:5173 and sign up with **the same email you use for Supabase** (step 4 explains why).
Then open the link in the email.

### 4. Set up email for other people

Supabase's built-in email is for testing. It only sends to members of your own Supabase team, and only a few
emails per hour. Before other people can sign up, connect an email service:

1. Create an account with an email service that supports SMTP, such as Resend, Brevo or SendGrid, and verify
   your sender address or domain there.
2. In Supabase, open **Authentication > Emails > SMTP Settings**, turn on custom SMTP and enter the values from
   that service.
3. Turn off "click tracking" in the email service. It can break the login links.
4. Check the email limit in **Authentication > Rate Limits**.

Also in **Authentication**, under the **Email** sign-in provider, keep **Confirm email** on and set the
minimum password length to 8.

### 5. Make your account the admin

Sign up first (step 3). Then run this in the Supabase **SQL Editor**, with your own email in lower case:

```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```

Refresh the app. You now see the admin panel. Later you can make other people admin on the **Users** page.

An admin account has no journal of its own. To log your own trades, sign up a second account with another email.

### 6. Put the code on GitHub

1. On GitHub, create a new **private** repository without a README.
2. In a terminal in this folder, run these lines with your own repository address:

```bash
git init
git add .
git status
git commit -m "Trading journal"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/YOUR-REPOSITORY.git
git push -u origin main
```

Look at the list from `git status` before you commit. `.env.local` and Google key files must **not** be in it.

### 7. Deploy on Vercel

1. In Vercel, choose **Add New > Project** and import the GitHub repository. Vercel recognises Vite by itself.
2. Before you press Deploy, open **Environment Variables** and add:

| Name | Value | Who can see it |
|---|---|---|
| `VITE_SUPABASE_URL` | Project URL | everyone (this is safe) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key | everyone (this is safe) |
| `SUPABASE_SECRET_KEY` | Secret key | server only |

3. Press **Deploy** and copy the address of your site, for example `https://my-journal.vercel.app`.
4. Back in Supabase, open **Authentication > URL Configuration**:
   - Change **Site URL** to your Vercel address.
   - Under **Redirect URLs**, add `https://my-journal.vercel.app/login` and
     `https://my-journal.vercel.app/reset-password`. Keep the localhost one if you still develop on your computer.

After you change an environment variable, deploy again (**Deployments > ... > Redeploy**). Never put `VITE_` in
front of a secret: everything with `VITE_` is public. The build stops if it finds a secret key there.

### 8. Google Sheet (optional)

The app works fully without this step.

1. Open [console.cloud.google.com](https://console.cloud.google.com) and create a project.
2. Open **APIs & Services > Library**, search for **Google Sheets API** and press **Enable**.
3. Open **IAM & Admin > Service Accounts > Create service account**. Give it a name. You can skip the roles.
4. Open the new account, then **Keys > Add key > Create new key > JSON**. A file is downloaded. Keep it private
   and outside this project folder. If Google says key creation is blocked, your organisation has a policy
   against it, and an organisation administrator must allow it.
5. Create an empty Google Sheet. Press **Share**, paste the service account's email (it ends in
   `.iam.gserviceaccount.com`) and make it **Editor**.
6. Add these in Vercel and deploy again (and in `.env.local` if you want it on your computer):

| Name | Value |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | `client_email` from the JSON file |
| `GOOGLE_PRIVATE_KEY` | `private_key` from the JSON file, from `-----BEGIN` to `END PRIVATE KEY-----\n` |
| `GOOGLE_SHEET_ID` | the address of the Sheet, or only the part between `/d/` and `/edit` |

7. In the app, open the admin **Overview** page and press **Sync to Google Sheet**.

The sync manages three tabs: Trades, Daily Checklist and User Scores. Each sync replaces their contents, so do not
type in them. Your own extra tabs are left alone. Everyone who can open the Sheet can read all users' trades,
notes and emails, so share it with care.

## If something goes wrong

| What you see | What to do |
|---|---|
| "Connect Supabase to start" | The two `VITE_` values are missing. Add them, then restart or deploy again. |
| "The database is not set up yet" | Run the three SQL files (step 2). |
| No email arrives | Look in spam. For other people's addresses, finish step 4. |
| An email link opens the wrong site | Check the Site URL and Redirect URLs (steps 3 and 7). |
| "The server setting ... is missing" | Add that name in Vercel, then deploy again. |
| "Share the Sheet with ..." | Share the Sheet with the shown email as Editor. |

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app and the admin functions on your computer |
| `npm run build` | Checks types and builds to `dist/` |
| `npm run typecheck` | Checks types only |

`npm run preview` shows the built site without the admin functions.

## How it works

- **Data rules** are in the SQL files. The database checks every request: users reach only their own rows, active
  admins can read all rows, and a deactivated user gets nothing, even with a login that is still valid.
- **Admin changes** go through `/api`. Every call checks the login token and the admin role on the server. The
  database itself refuses to remove the last active admin.
- **Pages** only use `api` from `src/services/index.ts`. The Supabase code is in `src/services/supabase/`.
- **Screenshots** are private files in a folder per user. The app shows them with links that work for one hour.
- **Score**: 1 point per good answer (stop loss and target: Yes, overtraded: No, strategy: Yes).
  Score = points / (filled days × 3) × 100. Days that are not filled are not counted. Scores are never stored;
  `calcScore` in `src/lib/score.ts` is used everywhere, also for the Google Sheet. Days follow India time.
- **Net P&L**: price difference × quantity − fees. Open trades are not counted.
