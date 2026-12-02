# Team Task Board: setup guide

This guide takes you from the zip file to a live website your whole team can open on a PC or phone. You do not need to install anything on your PC. Everything is done in the web browser and everything used here is **free**.

You will create 4 free accounts:

| Service | What it does |
|---|---|
| **Supabase** (supabase.com) | Stores the logins, tasks and comments |
| **Gmail** (an account you already have, or a new team one) | Sends the emails |
| **GitHub** (github.com) | Holds the website files |
| **Netlify** (netlify.com) | Puts the website online at a link like `https://yourteam-tasks.netlify.app` |

Plan about 30–40 minutes the first time.

---

## Why a website and not an APK?

A website works on every phone (Android and iPhone), tablet and PC with nothing to install. When you change something, everyone gets the update immediately. An APK only works on Android, has to be installed on each phone and must be re-sent after every change. On a phone, open the site in Chrome and tap **⋮ → Add to Home screen**. It then gets an icon and opens like an app.

---

## Step 1: Create the database (Supabase)

1. Go to **https://supabase.com** → **Start your project** → sign up (the "Continue with GitHub" option is easiest if you do Step 3 first, or just use email).
2. Click **New project**.
   - Name: `team-taskboard`
   - Database password: click **Generate a password** and save it somewhere safe.
   - Region: pick the closest one, e.g. **South Asia (Mumbai)**.
   - Click **Create new project** and wait 1–2 minutes.
3. In the left menu click **SQL Editor** → **+ New query**.
4. Open the file **`supabase/schema.sql`** from the zip in Notepad, select all (Ctrl+A), copy, paste it into the editor and click **Run**.
   - If a box asks to confirm a "destructive operation", click **Run this query**. (The file only removes old copies of its own rules so it can be run again safely.)
   - You should see **"Success. No rows returned"**.
5. **Turn off public sign-up** (so only admins can create accounts):
   left menu **Authentication** → **Sign In / Providers** (may be called *Providers* or *Settings*) → switch **off** "Allow new users to sign up" → **Save**.
6. Get your keys: left menu **Project Settings** (gear icon) → **API Keys**.
   - Open the **"Legacy API keys"** tab (if there is one) and copy:
     - **anon public** key → this is your `VITE_SUPABASE_ANON_KEY`
     - **service_role secret** key (click *Reveal*) → this is your `SUPABASE_SERVICE_ROLE_KEY`. **Keep this secret. Never share it.**
   - If there is no legacy tab, use the **Publishable key** for the first one and the **Secret key** for the second.
   - Then go to **Project Settings → Data API** (or the **Connect** button at the top) and copy the **Project URL** (looks like `https://abcdxyz.supabase.co`).

Keep these 3 values in a Notepad file for Step 4.

---

## Step 2: Gmail app password (for the emails)

The site sends emails from a Gmail account. A team account such as `yourcompany.tasks@gmail.com` is best.

1. Log in to that Gmail account, go to **https://myaccount.google.com/security**.
2. Turn on **2-Step Verification** (required by Google for the next step).
3. Go to **https://myaccount.google.com/apppasswords**.
4. App name: `Task Board` → **Create**. Google shows a 16-letter password like `abcd efgh ijkl mnop`.
5. Copy it **without spaces** (`abcdefghijklmnop`). This is your `SMTP_PASS`. The Gmail address is your `SMTP_USER`.

Gmail allows about 500 emails per day, which is plenty for a team.

> If you use Google Workspace (company Gmail) and the App Passwords page is missing, ask your Workspace admin to allow 2-Step Verification, or use a personal Gmail account.

---

## Step 3: Put the files on GitHub

1. Go to **https://github.com** and sign up (free).
2. Click **+** (top right) → **New repository**.
   - Name: `team-taskboard`
   - Choose **Private**
   - Click **Create repository**.
3. On the new page click the link **"uploading an existing file"**.
4. Unzip `team-taskboard.zip` on your PC. Open the **`team-taskboard`** folder, select **everything inside it** (Ctrl+A) and drag it onto the GitHub page.
   - Make sure you see `package.json`, `netlify.toml`, `index.html` and the folders `src`, `netlify`, `public` and `supabase` in the list.
5. Click **Commit changes**.

---

## Step 4: Put the website online (Netlify)

1. Go to **https://app.netlify.com** → **Sign up** → **Sign up with GitHub** (allow access).
2. Click **Add new project** (or *Add new site*) → **Import an existing project** → **GitHub**.
3. Pick the `team-taskboard` repository. (If you don't see it, click "Configure the Netlify app on GitHub" and allow it.)
4. Netlify fills in the build settings for you from the files (build command `npm run build`, publish directory `dist`). Leave them as they are.
5. Click **Add environment variables** (on the same page, or later under **Site configuration → Environment variables**) and add these **7** values:

| Key | Value |
|---|---|
| `VITE_SUPABASE_URL` | your Project URL from Step 1 |
| `VITE_SUPABASE_ANON_KEY` | your anon / publishable key |
| `SUPABASE_URL` | your Project URL again |
| `SUPABASE_SERVICE_ROLE_KEY` | your service_role / secret key |
| `SMTP_USER` | the Gmail address |
| `SMTP_PASS` | the 16-letter app password (no spaces) |
| `MAIL_FROM_NAME` | `Team Task Board` (or your company name) |

6. Click **Deploy**. Wait 1–2 minutes until it says **Published**.
7. Optional, for a nicer link: **Site configuration → Change site name** → e.g. `plc-team-tasks` → your link becomes `https://plc-team-tasks.netlify.app`.

> If you added the variables **after** the first deploy, go to **Deploys → Trigger deploy → Deploy site** so they take effect.

---

## Step 5: First login

1. Open your Netlify link.
2. On the login page click **"First-time setup (create default admins)"** at the bottom. It creates two admin accounts:

| Login ID | Password |
|---|---|
| `admin1` | `Admin@123` |
| `admin2` | `Admin@123` |

3. Log in as `admin1`. You are asked to set a new password straight away.
4. Give `admin2` to the second admin person; they will also be asked to set their own password.
5. Click on your name (top right) → *Change password* whenever you want to change it again.

You can rename the admins (e.g. to their real names) in **Users → Edit**.

---

## Step 6: Daily use

**Admin**

- **Users** tab → **+ Create User**: enter full name, login ID, email, password (one is generated for you) and role. The person receives an email with the website link and their login details. They must choose their own password at first login.
- In **Users** you can also edit people, reset a forgotten password (it is emailed to them) and **Disable** someone who leaves. Disabled people can no longer log in; their old tasks stay.
- **Dashboard** → **+ Create Task**: name, description, project stage (free text), priority (High / Medium / Low), start date, deadline, and assignees. Pick one person, several, or **Select all employees**.
  - Each person gets **their own card** with their own status, and an email with the task details and a motivational quote.
- Click any card to change its status, **Edit task**, remove one person, or **Delete task**.
- Only admins can move a card to **Completed** (or move it back out of Completed).

**Employee**

- Sees **all** tasks of the team. Use the *Everyone / My tasks* filter to see only their own.
- Can move **their own** cards between *Today's Task, Open, In Progress, Implemented* and *Blocked*. They drag the card, or click it and choose a status (easier on phones).
- Can **comment** on any card, e.g. to report a difficulty. Comments show the name and time.

**Everyone**

- The **History** tab on a card shows who moved it and when.
- Cards past their deadline show **Late** in red, and the red "overdue" button at the top shows only those.
- The board updates by itself when someone else changes something.

---

## Changing things later

- To change a file: open it on GitHub → pencil icon ✏️ → edit → **Commit changes**. Netlify rebuilds the site automatically in about a minute.
- Supabase free projects **pause after 7 days with no use at all**. With daily use this won't happen. If it does, log in to supabase.com and click **Restore project**.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Page says "Almost there… not connected to Supabase" | `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` missing or misspelled in Netlify. Fix them, then **Trigger deploy**. |
| "First-time setup" says *Server is not configured* | `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` missing in Netlify. Add them and redeploy. |
| "First-time setup" says *Database is not ready* | Run `supabase/schema.sql` again in the Supabase SQL Editor (Step 1.4). |
| "Wrong login ID or password" for admin1 | Did you click First-time setup? Login IDs are lowercase. |
| Emails do not arrive | Check spam first. Then check `SMTP_USER` and `SMTP_PASS` (16 letters, no spaces) and that 2-Step Verification is on. The task/user is still created even if the email fails, and the green message tells you whether the email was sent. |
| A 404 page after refreshing | Make sure `netlify.toml` was uploaded to GitHub. |

---

## For a developer (optional)

- Frontend: React + Vite (`src/`). Backend: Supabase Postgres with Row Level Security (`supabase/schema.sql`), plus three Netlify Functions (`netlify/functions/`) for work that needs the secret key: creating admins on first setup, managing users, and sending emails (Nodemailer over Gmail SMTP).
- Login IDs map to hidden Supabase Auth emails `<loginid>@users.taskboard.app` (see `LOGIN_DOMAIN`). The real email lives in `profiles.email`.
- The database enforces the rules too (not just the screen): employees can only update the status of their own card, never to or from `completed`; only admins can write tasks.
- Run locally: copy `.env.example` to `.env`, then `npm install` and `npx netlify dev`.
