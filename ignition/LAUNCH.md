# Website launch — 20 December 2026

Until launch, the public sees a **"launching soon" teaser on every URL** of
mdpva.org. The team sees the real site with a secret **preview link**. On stage,
the Honorary President presses the shutter on the **launch link**, and the site
opens to everyone.

| Piece | Where |
|---|---|
| Gate (decides teaser vs real site) | `worker/index.js` |
| Teaser page | `src/pages/coming-soon.astro` |
| Stage launch screen | `src/pages/launch-stage.astro` |
| Config (KV flag, kill switch) | `wrangler.jsonc` |

The `/admin` CMS, images and other files are never gated.

---

## 1. One-time setup (before merging to `main`)

Pick two codes: long and hard to guess, letters/numbers/dashes only.
For example `mdpva-team-7f3k9q2x` and `mdpva-stage-p4m8w1zr`.

From a machine logged in to the Cloudflare account that owns mdpva.org
(`npx wrangler login`):

```sh
npx wrangler versions secret put PREVIEW_CODE   # paste the team code
npx wrangler versions secret put LAUNCH_CODE    # paste the stage code
```

Use `versions secret put`, not plain `secret put`. Pushing a branch makes
Cloudflare build an undeployed preview version, and plain `secret put` then
refuses with "the latest version of your Worker isn't currently deployed".
`versions secret put` stores the secrets without deploying anything, and the
next deploy from `main` keeps them.

Then merge to `main`. The usual Cloudflare deploy runs, and on that first
deploy Wrangler creates the `LAUNCH_STATE` KV namespace by itself.

> If the deploy log complains about the KV namespace, create it by hand with
> `npx wrangler kv namespace create LAUNCH_STATE` and add the printed `id` to
> the `kv_namespaces` entry in `wrangler.jsonc`.

Check after deploying:

- In a private/incognito window, `https://mdpva.org/` and `https://mdpva.org/about`
  both show the teaser.
- `https://mdpva.org/?preview=<team code>` shows the real site, and keeps showing
  it in that browser (remembered for 60 days).
- If the preview link only shows the teaser, the secrets didn't carry over.
  Run plain `npx wrangler secret put PREVIEW_CODE` and `... LAUNCH_CODE` now.
  The latest version is deployed at this point, so the plain command works.

## 2. The two links

| Link | Who | What it does |
|---|---|---|
| `https://mdpva.org/?preview=<team code>` | Team only | Shows the real site in that browser. `?preview=off` goes back to the teaser. |
| `https://mdpva.org/launch/<stage code>` | Stage + one backup person | The launch screen. Works on **any** laptop or phone, no login. |

Add `?rehearsal` to the launch link to run the full show **without launching**:
`https://mdpva.org/launch/<stage code>?rehearsal`

Keep both codes inside the team. If one leaks, change it with
`npx wrangler secret put <NAME>` (old links stop working right away).

## 3. Rehearse (by 19 December, at the venue)

1. Open the launch link with `?rehearsal` on the stage laptop, through the venue
   projector and sound system.
2. Click **Arm launch screen**. The page goes full screen and shows the aperture.
3. Press the clicker. You should see and hear the 5-second countdown, the shutter
   click and flash, and the aperture opening onto the homepage.
4. Press **R** to reset and run it again. The public site stays hidden throughout.

Test the clicker you will actually use. Space, Enter, Page Down/Up, the arrow
keys, the presenter "blank" key (B / .) and a mouse click or tap all trigger it.

## 4. Launch day

**Before the ceremony**

- Stage laptop: open the launch link **without** `?rehearsal`. The setup panel
  should say *Public site: Hidden* and *Mode: Live launch*.
- Plug in the clicker. Turn on the sound.
- Backup person: have the same launch link open on their phone (also printed
  as a QR code on a card).
- When the emcee calls the Honorary President, click **Arm launch screen**.
  Press `Esc` if you need to step back.

**The press**

The countdown starts and the site goes live at the same moment. Every page
opens to the public within about a minute, usually a few seconds. Anyone
already sitting on the teaser is moved to the real site automatically.

A tiny dot in the bottom-left corner shows the operator what happened:
green = live confirmed, amber = sending, red = retrying (check the internet;
it keeps retrying by itself).

**If the stage laptop fails:** the backup person opens the launch link on their
phone, taps **Arm**, then taps the screen. The site goes live the same way.

**If you launched by accident:** open the launch link and use
*Hide the site again (undo launch)* in the setup panel.

## 5. Emergency switch (gate itself misbehaving)

In `wrangler.jsonc` set `"PRELAUNCH_GATE": "off"` and push to `main`. After
the deploy, the gate is skipped and the whole site is public, as it was
before.

## 6. After launch (any time in January)

The gate is harmless once launched, but it can be removed to go back to plain
static hosting. Delete `worker/index.js`, `src/pages/coming-soon.astro` and
`src/pages/launch-stage.astro`. In `wrangler.jsonc`, remove `main`,
`assets.binding`, `assets.run_worker_first`, `kv_namespaces` and `vars`. Push.
