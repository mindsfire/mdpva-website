// Pre-launch gate for mdpva.org.
//
// The site itself stays fully static (built by Astro into ./dist). This tiny
// Worker sits in front of it until launch day and decides, per page request:
//
//   * launched          -> serve the real site to everyone
//   * team preview      -> serve the real site (cookie set by ?preview=<PREVIEW_CODE>)
//   * everyone else     -> serve the "launching soon" teaser on every URL
//
// The launch itself is a single flag in KV, flipped from the stage page at
// /launch/<LAUNCH_CODE> when the Honorary President presses the shutter.
//
// Secrets (set with `npx wrangler secret put <NAME>`, never committed):
//   PREVIEW_CODE  – team preview link:  https://mdpva.org/?preview=<code>
//   LAUNCH_CODE   – stage launch link:  https://mdpva.org/launch/<code>
//
// Kill switch: set the PRELAUNCH_GATE var to "off" in wrangler.jsonc and
// redeploy to bypass the gate entirely (the site becomes public as before).

const COOKIE = "mdpva_preview";
const KV_KEY = "launched";
const TEASER_PATH = "/coming-soon/";
const STAGE_PATH = "/launch-stage/";
// Requests for files with an extension (css, js, images, fonts, xml...) are
// not pages; pass them straight through. ".html" is still treated as a page.
const FILE_EXT = /\.[a-z0-9]+$/i;

// Short per-isolate cache so busy pages don't read KV on every request.
let cached = { value: null, at: 0 };
const CACHE_MS = 10_000;

export default {
  async fetch(request, env) {
    if (env.PRELAUNCH_GATE === "off" || !env.LAUNCH_STATE) {
      return env.ASSETS.fetch(request);
    }
    try {
      return await handle(request, env);
    } catch (err) {
      // Fail open: a broken gate must never take the site down.
      console.error("prelaunch gate error", err);
      return env.ASSETS.fetch(request);
    }
  },
};

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;

  // Stage launch routes: /launch/<code>[/status|/go|/reset]
  const stage = path.match(/^\/launch\/([^/]+)(?:\/(status|go|reset))?\/?$/);
  if (stage) return handleStage(request, env, url, stage[1], stage[2]);

  // Public status, polled by the teaser so open tabs flip when the site launches.
  if (path === "/__launch-status") {
    return json({ launched: await isLaunched(env) });
  }

  // CMS and static files are never gated.
  if (path === "/admin" || path.startsWith("/admin/")) return env.ASSETS.fetch(request);
  if (FILE_EXT.test(path) && !path.endsWith(".html")) return env.ASSETS.fetch(request);

  // Team preview link: ?preview=<code> sets the cookie, ?preview=off clears it.
  const preview = url.searchParams.get("preview");
  if (preview !== null) {
    url.searchParams.delete("preview");
    if (preview === "off") {
      return redirect(url, `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
    }
    if (env.PREVIEW_CODE && (await same(preview, env.PREVIEW_CODE))) {
      const token = await sha256(`preview:${env.PREVIEW_CODE}`);
      return redirect(
        url,
        `${COOKIE}=${token}; Path=/; Max-Age=${60 * 60 * 24 * 60}; HttpOnly; Secure; SameSite=Lax`,
      );
    }
    // Wrong code: behave as if no code was given.
  }

  const launched = await isLaunched(env);

  // The teaser and stage pages are only ever served through the gate.
  if (path.startsWith(TEASER_PATH.slice(0, -1)) || path.startsWith(STAGE_PATH.slice(0, -1))) {
    return launched ? Response.redirect(new URL("/", url), 302) : serveTeaser(request, env);
  }

  if (launched || (await hasAccess(request, env))) return env.ASSETS.fetch(request);
  return serveTeaser(request, env);
}

async function handleStage(request, env, url, code, action) {
  // An unknown code looks exactly like any other hidden page.
  if (!env.LAUNCH_CODE || !(await same(code, env.LAUNCH_CODE))) {
    return serveTeaser(request, env);
  }

  // The stage browser gets its own short-lived access cookie, so it can show
  // the real site behind the reveal no matter whose laptop it is.
  const token = await sha256(`stage:${env.LAUNCH_CODE}`);
  const cookie = `${COOKIE}=${token}; Path=/; Max-Age=${60 * 60 * 48}; HttpOnly; Secure; SameSite=Lax`;

  if (!action) {
    const page = await env.ASSETS.fetch(new Request(new URL(STAGE_PATH, url)));
    return new Response(page.body, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "x-robots-tag": "noindex, nofollow",
        "set-cookie": cookie,
      },
    });
  }

  if (action === "status") {
    return json({ launched: await isLaunched(env, true) }, cookie);
  }

  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
  }

  if (action === "go") {
    if (!(await isLaunched(env, true))) {
      await env.LAUNCH_STATE.put(KV_KEY, new Date().toISOString());
    }
    cached = { value: true, at: Date.now() };
    return json({ launched: true }, cookie);
  }

  // action === "reset": hide the site again (rehearsals / accidental launch).
  await env.LAUNCH_STATE.delete(KV_KEY);
  cached = { value: false, at: Date.now() };
  return json({ launched: false }, cookie);
}

async function isLaunched(env, fresh = false) {
  if (!fresh && cached.value !== null && Date.now() - cached.at < CACHE_MS) {
    return cached.value;
  }
  const value = (await env.LAUNCH_STATE.get(KV_KEY)) !== null;
  cached = { value, at: Date.now() };
  return value;
}

async function hasAccess(request, env) {
  const cookies = request.headers.get("cookie") || "";
  const match = cookies.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`));
  if (!match) return false;
  const given = match[1];
  if (env.PREVIEW_CODE && given === (await sha256(`preview:${env.PREVIEW_CODE}`))) return true;
  if (env.LAUNCH_CODE && given === (await sha256(`stage:${env.LAUNCH_CODE}`))) return true;
  return false;
}

async function serveTeaser(request, env) {
  const method = request.method === "HEAD" ? "HEAD" : "GET";
  const page = await env.ASSETS.fetch(new Request(new URL(TEASER_PATH, request.url), { method }));
  return new Response(page.body, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      // Never let browsers or proxies keep the teaser once the site launches.
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}

function redirect(url, cookie) {
  return new Response(null, {
    status: 302,
    headers: { location: url.pathname + url.search, "set-cookie": cookie, "cache-control": "no-store" },
  });
}

function json(body, cookie) {
  const headers = { "content-type": "application/json", "cache-control": "no-store" };
  if (cookie) headers["set-cookie"] = cookie;
  return new Response(JSON.stringify(body), { headers });
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Compare via hashes so the check takes the same time whatever the input.
async function same(a, b) {
  return (await sha256(a)) === (await sha256(b));
}
