# Sveltia CMS — setup

The content editor lives at **`https://mdpva.org/admin`**. It reads
`public/admin/config.yml` and commits Markdown straight to the `main` branch of
`mindsfire/mdpva-website` — which triggers a Cloudflare redeploy. The content
has no database.

People sign in with a **username and password**. Accounts are handled by
[Sveltia CMS Additions](https://sveltiacms.app/en/docs/additions), a small
Cloudflare Worker (`mdpva-cms-accounts`, Mindsfire account) whose config lives in
[`cms-accounts/`](../cms-accounts). The site itself stays fully static.

---

## 1. First-time setup

1. **Deploy the worker** from `cms-accounts/`:
   ```sh
   npm install
   CLOUDFLARE_ACCOUNT_ID=<Mindsfire account id> npx wrangler deploy
   ```
2. **Set the admin secret**, a random value of at least 32 characters
   (`openssl rand -base64 32`). Keep it in a password manager, never in the repo:
   ```sh
   CLOUDFLARE_ACCOUNT_ID=<Mindsfire account id> npx wrangler secret put ADMIN_SECRET
   ```
3. **Run the setup wizard**: open `https://mdpva.org/admin`, choose
   **Use Admin Secret**, and enter it. The wizard creates the first admin, then
   a GitHub App. Install the app on **Only select repositories** with just
   `mindsfire/mdpva-website`.

---

## 2. Manage people

In the CMS, open **Administration** then **Users**.

- **Add someone**: **Add User**, role **Editor**. The CMS shows a temporary
  password once; they choose their own (12+ characters) at first sign-in.
- **Forgotten password**: **Reset Password** in the menu next to their name gives
  a new temporary password. There are no automatic reset emails.
- **Remove access**: disable or delete the account there.
- **Keep GitHub sign-in for the team**: turn on **Allow signing in with GitHub**
  under **Sign-In**, and set each person's GitHub username on their account.
- **No admin can sign in**: open the wizard with the admin secret and use
  **Reset Admin Password**.

---

## 3. Publish

Create or edit an entry, then **Save**. Saving commits straight to `main`
(`publish_mode: simple`, no drafts or review), Cloudflare rebuilds, and the change
is live in about 1-2 minutes.

---

## Notes

- **Who can log in**: people with an account under **Administration > Users**.
  Editors can edit every section; roles can't be limited to certain sections.
- **Updating the accounts worker**: change the `@sveltia/cms-additions` version in
  `cms-accounts/package.json`, run `npm install`, and deploy again. It is not
  deployed by the site's GitHub Action.
- **Images — compress before uploading**: uploads land in `public/uploads/` and
  are referenced as `/uploads/<file>`. The build does **not** resize or compress
  them, and each upload is committed into git permanently. Before uploading a
  photo, resize to ~2000px on the long edge and export JPEG at ~80% quality
  (aim for under ~500KB) — e.g. via https://squoosh.app or macOS Preview. Sponsor
  logos should be much smaller (they render tiny). A high-res, uncompressed
  upload slows the page **and** bloats the repo.
- **Local editing** (optional): run the CMS against local files with
  `npx @sveltia/cms-server` and add `local_backend: true` to `config.yml` —
  handy for drafting offline. Not required.
