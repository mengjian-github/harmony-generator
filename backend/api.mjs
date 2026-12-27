// Harmony Generator's own /api routes: auth me/logout, Stripe checkout,
// webhook, plan, portal and the contact form. Auth config/start/callback are
// the kit's (lib/shipsite-auth.mjs), mounted first in worker.mjs.

const STRIPE_API = "https://api.stripe.com/v1";

import { handleShipsiteAuth } from "../lib/shipsite-auth.mjs";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

async function readSession(request, env) {
  const cookie = request.headers.get("Cookie") ?? "";
  const m = cookie.match(/(?:^|;\s*)shipsite_session=([^;]+)/);
  if (!m) return null;
  const tokenHash = await sha256Hex(decodeURIComponent(m[1]));
  // The kit creates shipsite_sessions lazily on first sign-in; a visitor who
  // carries a stale cookie before that must not get a 500.
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS shipsite_sessions (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, user_sub TEXT NOT NULL, user_email TEXT, expires_at TEXT NOT NULL)"
  ).run();
  const row = await env.DB.prepare(
    "SELECT id, user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash=?"
  ).bind(tokenHash).first();
  if (!row) return null;
  if (row.expires_at && row.expires_at < Math.floor(Date.now() / 1000)) return null;
  return row;
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function pickSecretKey(env) {
  if (env.SHIPSITE_ENVIRONMENT === "production") return env.PAYMENT_SECRET_KEY ?? null;
  return env.PAYMENT_TEST_SECRET_KEY ?? env.PAYMENT_SECRET_KEY ?? null;
}

async function stripeCall(key, path, params) {
  const res = await fetch(`${STRIPE_API}${path}`, {
    method: params ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      ...(params ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: params ? new URLSearchParams(params).toString() : undefined,
  });
  const data = await res.json();
  return { ok: res.ok, data };
}

const TIERS = {
  free: { name: "Free", price_usd: 0, limits: { max_harmony_parts: 4, max_file_length_minutes: 10, export_bit_depth: 16, export_sample_rate_khz: 44.1 } },
  studio: { name: "Studio", price_usd: 8, annual_usd: 72, limits: { max_harmony_parts: 6, max_file_length_minutes: 30, export_bit_depth: 24, export_sample_rate_khz: 96 } },
  producer: { name: "Producer", price_usd: 20, annual_usd: 180, limits: { max_harmony_parts: 8, max_file_length_minutes: 120, export_bit_depth: 32, export_sample_rate_khz: 192 } },
};

async function findProduct(key, env, tierId) {
  const { ok, data } = await stripeCall(key, "/products?limit=100&active=true");
  if (!ok) return null;
  return (data.data ?? []).find(
    (p) => p.metadata?.shipsite_project_id === env.SHIPSITE_PROJECT_ID && p.metadata?.shipsite_tier_id === tierId
  ) ?? null;
}

async function priceForPeriod(key, product, period) {
  const { ok, data } = await stripeCall(key, `/prices?product=${encodeURIComponent(product.id)}&limit=100&active=true`);
  if (!ok) return null;
  const interval = period === "annual" ? "year" : "month";
  return (data.data ?? []).find((p) => p.recurring?.interval === interval) ?? null;
}

async function grant(env, order) {
  // Atomic, idempotent: only a pending order moves to paid once.
  const moved = await env.DB.prepare(
    "UPDATE orders SET status='paid', updated_at_ms=? WHERE id=? AND status='pending'"
  ).bind(Date.now(), order.id).run();
  if (!moved.meta.changes) return false;
  const periodEnd = Date.now() + (order.period === "annual" ? 365 : 30) * 86400000;
  const userKey = order.user_sub || order.user_email;
  await env.DB.prepare(
    `INSERT INTO plans (user_key, user_sub, user_email, tier, period, status, current_period_end_ms, updated_at_ms)
     VALUES (?,?,?,?,?,?,?,?)
     ON CONFLICT(user_key) DO UPDATE SET tier=excluded.tier, period=excluded.period,
       status=excluded.status, current_period_end_ms=excluded.current_period_end_ms,
       updated_at_ms=excluded.updated_at_ms`
  ).bind(userKey, order.user_sub ?? null, order.user_email ?? null, order.tier, order.period,
    "active", periodEnd, Date.now()).run();
  return true;
}

// GET /api/pay/status: what the buyer's browser checks before it starts an
// inline checkout — keys bound, which mode the charge runs in, this project's
// id and the price ids checkout charges with. The Stripe product lookup is
// cached for ten minutes so the click path stays fast.
let productCache = null;
async function handlePayStatus(request, env) {
  const key = pickSecretKey(env);
  const mode = key && /^sk_live_|^rk_live_/.test(key) ? "live" : key ? "test" : "setup";
  let products = [];
  if (key) {
    if (productCache && Date.now() - productCache.at < 600000) products = productCache.ids;
    else {
      const { ok, data } = await stripeCall(key, "/products?limit=100&active=true");
      if (ok) {
        products = (data.data ?? [])
          .filter((p) => p.metadata?.shipsite_project_id === env.SHIPSITE_PROJECT_ID)
          .map((p) => p.default_price)
          .filter(Boolean);
        productCache = { at: Date.now(), ids: products };
      }
    }
  }
  return json({
    keysBound: !!key,
    mode,
    checkoutReady: !!key,
    project: env.SHIPSITE_PROJECT_ID ?? "",
    products,
  });
}

async function handlePayCheckout(request, env) {
  const key = pickSecretKey(env);
  if (!key) return json({ error: "payment_not_connected" }, 503);
  const session = await readSession(request, env);
  if (!session) {
    // A signed-out buyer never meets a bare 401: hand them to sign-in with a
    // return straight to this checkout, so the plan they picked still reaches
    // Stripe's hosted page after the sign-in comes back (like /api/pay/portal).
    const url = new URL(request.url);
    return Response.redirect(
      `${url.origin}/api/auth/google/start?returnTo=${encodeURIComponent(url.pathname + url.search)}`,
      303,
    );
  }
  const url = new URL(request.url);
  // Both forms are accepted: `plan` is the published checkout link's form
  // (/api/pay/checkout?plan=studio, the link every pricing CTA points at),
  // `tier` + `period` the older form.
  const planParam = url.searchParams.get("plan");
  const tierId = planParam
    ? (planParam.endsWith("-annual") ? planParam.slice(0, -"-annual".length) : planParam)
    : url.searchParams.get("tier");
  const period = planParam
    ? (planParam.endsWith("-annual") ? "annual" : "monthly")
    : url.searchParams.get("period") === "annual" ? "annual" : "monthly";
  if (!TIERS[tierId] || tierId === "free") return json({ error: "invalid_tier" }, 400);
  const product = await findProduct(key, env, tierId);
  if (!product) return json({ error: "product_not_configured" }, 503);
  const price = await priceForPeriod(key, product, period);
  if (!price) return json({ error: "price_not_configured" }, 503);

  const origin = url.origin;
  const params = {
    mode: "subscription",
    "line_items[0][price]": price.id,
    "line_items[0][quantity]": "1",
    "client_reference_id": session.user_sub || session.user_email,
    "metadata[shipsite_project_id]": env.SHIPSITE_PROJECT_ID,
    "metadata[shipsite_tier_id]": tierId,
    "success_url": `${origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
    "cancel_url": `${origin}/pricing/?canceled=1`,
  };
  // Entry offer: Studio's first month at $1, first-time customers only
  // (no paid order for this user in our own ledger).
  if (tierId === "studio" && period === "monthly") {
    const prior = await env.DB.prepare(
      "SELECT id FROM orders WHERE user_email=? AND status='paid' LIMIT 1"
    ).bind(session.user_email).first();
    if (!prior) {
      const off = Math.max(0, (TIERS.studio.price_usd - 1) * 100);
      if (off > 0) {
        const coupon = await stripeCall(key, "/coupons", {
          amount_off: String(off), currency: "usd", duration: "once", name: "Harmony Generator intro — first month $1",
        });
        if (coupon.ok) params["discounts[0][coupon]"] = coupon.data.id;
      }
    }
  }
  const created = await stripeCall(key, "/checkout/sessions", params);
  if (!created.ok) return json({ error: "checkout_failed" }, 502);
  const orderId = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO orders (id, user_sub, user_email, tier, period, amount_usd, currency, provider, provider_order_id, status, created_at_ms, updated_at_ms)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
  ).bind(orderId, session.user_sub ?? null, session.user_email ?? null, tierId, period,
    period === "annual" ? TIERS[tierId].annual_usd : TIERS[tierId].price_usd, "usd", "stripe",
    created.data.id, "pending", Date.now(), Date.now()).run();
  return Response.redirect(created.data.url, 303);
}

// A visitor who clicks a buy or account link is a browser navigation; the
// page's own checkout handoff (lib/shipsite-funnel.js) fetches with
// X-Shipsite-Checkout: inline-v1 and wants the JSON body. When an error
// answer would otherwise be shown raw to the clicker, send them to the
// pricing page, which explains the situation in plain words. Success
// redirects (Stripe hosted checkout, billing portal) are 3xx with a
// Location elsewhere and never reach here.
function navigationToPage(request) {
  if (request.headers.get("X-Shipsite-Checkout") === "inline-v1") return false;
  const mode = request.headers.get("Sec-Fetch-Mode");
  if (mode && mode !== "navigate") return false;
  if (mode === "navigate") return true;
  const accept = request.headers.get("Accept") ?? "";
  return accept.includes("text/html");
}

function pageIfNavigation(request, response) {
  if (response.status < 400) return response;
  if (!navigationToPage(request)) return response;
  const url = new URL(request.url);
  return Response.redirect(`${url.origin}/pricing/?checkout=unavailable`, 303);
}

async function handlePayReturn(request, env) {
  const url = new URL(request.url);
  const sessionId = url.searchParams.get("session_id");
  if (!sessionId) return json({ ok: true });
  const key = pickSecretKey(env);
  if (!key) return json({ error: "payment_not_connected" }, 503);
  const order = await env.DB.prepare(
    "SELECT * FROM orders WHERE provider_order_id=?"
  ).bind(sessionId).first();
  if (!order || order.status !== "pending") return Response.redirect(`${url.origin}/pricing/?canceled=1`, 303);
  const { ok, data } = await stripeCall(key, `/checkout/sessions/${encodeURIComponent(sessionId)}`);
  if (!ok) return json({ error: "verification_failed" }, 502);
  if (data.payment_status !== "paid" || data.status !== "complete") {
    return Response.redirect(`${url.origin}/pricing/?pending=1`, 303);
  }
  if (data.metadata?.shipsite_project_id !== env.SHIPSITE_PROJECT_ID || data.metadata?.shipsite_tier_id !== order.tier) {
    return json({ error: "order_mismatch" }, 400);
  }
  await grant(env, order);
  return Response.redirect(`${url.origin}/pricing/?paid=1`, 303);
}

async function verifyStripeSignature(request, body, secret) {
  const header = request.headers.get("Stripe-Signature") ?? "";
  const entries = header.split(",").map((p) => {
    const eq = p.indexOf("=");
    return eq < 0 ? [p.trim(), ""] : [p.slice(0, eq).trim(), p.slice(eq + 1)];
  });
  const find = (name) => entries.find(([k]) => k === name)?.[1] ?? "";
  const tRaw = find("t");
  const sig = find("v1");
  if (!tRaw || !sig) return false;
  // backend-contract.md: 签名错误一律 400. An unparseable timestamp would
  // build an invalid Date and the freshness check below must refuse it as a
  // bad signature, never throw (a throw here surfaced as 503 handler_error,
  // which the provider would retry instead of reading as a refusal).
  const t = Number(tRaw);
  if (!Number.isFinite(t)) return false;
  if (Math.abs(Date.now() / 1000 - t) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${body}`));
  const expected = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const expectedBytes = expected.match(/.{2}/g) ?? [];
  const sigBytes = sig.match(/.{2}/g) ?? [];
  if (expectedBytes.length !== 32 || sigBytes.length !== 32) return false;
  let diff = 0;
  for (let i = 0; i < 32; i += 1) diff |= parseInt(expectedBytes[i], 16) ^ parseInt(sigBytes[i], 16);
  return diff === 0;
}

// The Studio intro offer: first month $1 for new customers, ending at the
// same instant GET /api/pay/plan names in `offers` and checkout applies.
const STUDIO_INTRO_END = Date.parse("2027-02-01T23:59:59.000Z");

function studioIntroActive() {
  return Date.now() < STUDIO_INTRO_END;
}

async function handlePayWebhook(request, env) {
  const secret = env.PAYMENT_WEBHOOK_SECRET ?? env.STRIPE_WEBHOOK_SECRET;
  const raw = await request.text();
  // Signature first, always: a wrong signature — including when no signing
  // secret is bound yet, so nothing can match — is a refusal the provider
  // reads (400, no retry), never a route failure it would retry (503).
  if (!secret || !(await verifyStripeSignature(request, raw, secret))) return json({ error: "invalid_signature" }, 400);
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: "invalid_payload" }, 400); }
  return fulfillStripeEvent(event, env);
}

// Shared with the platform relay (worker.mjs): both deliveries run the same
// idempotent dedupe and grant, so neither path can double-grant or miss one.
export async function fulfillStripeEvent(event, env) {
  const kind = event?.type ?? "unknown";
  if (event?.id) {
    const seen = await env.DB.prepare("SELECT event_id FROM webhook_events WHERE event_id=?")
      .bind(event.id).first();
    if (seen) return json({ received: true });
    await env.DB.prepare("INSERT INTO webhook_events (event_id, kind, seen_at_ms) VALUES (?,?,?)")
      .bind(event.id, kind, Date.now()).run();
  }
  if (kind === "checkout.session.completed") {
    const session = event.data?.object ?? {};
    if (session.metadata?.shipsite_project_id !== env.SHIPSITE_PROJECT_ID) return json({ received: true });
    const order = await env.DB.prepare("SELECT * FROM orders WHERE provider_order_id=?")
      .bind(session.id).first();
    if (order && (session.payment_status ?? "paid") === "paid") {
      if (order.status === "pending") {
        await env.DB.prepare("UPDATE orders SET status='paid', updated_at_ms=? WHERE id=? AND status='pending'")
          .bind(Date.now(), order.id).run();
      }
    }
    return json({ received: true });
  }
  if (kind === "customer.subscription.deleted") {
    const sub = event.data?.object ?? {};
    await env.DB.prepare(
      "UPDATE plans SET status='canceled', updated_at_ms=? WHERE user_key IN (SELECT user_key FROM plans WHERE provider_subscription_id=?)"
    ).bind(Date.now(), sub.id).run();
    return json({ received: true });
  }
  return json({ received: true });
}

async function activePlan(env, session) {
  if (!session) return null;
  const userKey = session.user_sub || session.user_email;
  const row = await env.DB.prepare(
    "SELECT * FROM plans WHERE user_key=? AND status='active'"
  ).bind(userKey).first();
  if (row && row.current_period_end_ms && row.current_period_end_ms > Date.now()) return row;
  return null;
}

// The catalog every pricing control and QA's entitlement checks read from:
// one entry per tier for sale (monthly and annual alike), and the one intro
// offer whose `ends_at` is the exact instant checkout stops applying it.
const PLAN_TIERS = [
  { id: "free", period: "monthly", price_usd: 0, name: "Free", features: TIERS.free.limits },
  { id: "studio", period: "monthly", price_usd: 1, price_anchor_usd: 8, regular_price_usd: 8, name: "Studio", features: TIERS.studio.limits },
  { id: "studio-annual", period: "annual", price_usd: 72, price_anchor_usd: 72, regular_price_usd: 72, name: "Studio (annual)", features: TIERS.studio.limits },
  { id: "producer", period: "monthly", price_usd: 20, price_anchor_usd: 20, regular_price_usd: 20, name: "Producer", features: TIERS.producer.limits },
  { id: "producer-annual", period: "annual", price_usd: 180, price_anchor_usd: 180, regular_price_usd: 180, name: "Producer (annual)", features: TIERS.producer.limits },
];

async function handlePayPlan(request, env) {
  const session = await readSession(request, env);
  const plan = await activePlan(env, session);
  const tier = plan ? (TIERS[plan.tier] ?? TIERS.free) : TIERS.free;
  return json({
    plan: plan ? plan.tier : "free",
    name: tier.name,
    period: plan ? plan.period : "monthly",
    current_period_end_ms: plan ? plan.current_period_end_ms : null,
    ...tier.limits,
    plans: PLAN_TIERS.map((t) => ({
      id: t.id,
      period: t.period,
      name: t.name,
      price_usd: t.price_usd,
      price_anchor_usd: t.price_anchor_usd,
      regular_price_usd: t.regular_price_usd,
      features: t.features,
    })),
    // The same end checkout applies: while `active` is true, Studio's first
    // month charges $1 (handlePayCheckout's intro coupon) and stops after it.
    offers: [
      {
        plan: "studio",
        period: "monthly",
        price_usd: 1,
        regular_price_usd: 8,
        ends_at: "2027-02-01T23:59:59.000Z",
        active: studioIntroActive(),
      },
    ],
  });
}

async function handlePayPortal(request, env) {
  const key = pickSecretKey(env);
  if (!key) return json({ error: "payment_not_connected" }, 503);
  const session = await readSession(request, env);
  if (!session) return json({ error: "auth_required" }, 401);
  const url = new URL(request.url);
  const email = session.user_email ?? "";
  let customer = "";
  if (email) {
    const found = await stripeCall(key, `/customers?email=${encodeURIComponent(email)}&limit=1`);
    if (found.ok && found.data.data?.[0]) customer = found.data.data[0].id;
  }
  if (!customer) return json({ error: "no_customer" }, 404);
  const { ok, data } = await stripeCall(key, "/billing_portal/sessions", {
    customer, return_url: `${url.origin}/pricing/`,
  });
  if (!ok) return json({ error: "portal_failed" }, 502);
  return Response.redirect(data.url, 303);
}

async function handleContact(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body;
  try { body = await request.json(); } catch { return json({ error: "invalid_body" }, 400); }
  const email = String(body.email ?? "").trim();
  const message = String(body.message ?? "").trim();
  const name = String(body.name ?? "").trim();
  const topic = String(body.topic ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 5 || message.length > 5000) {
    return json({ error: "invalid_body" }, 400);
  }
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const since = Date.now() - 300000;
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE ip=? AND created_at_ms>?"
  ).bind(ip, since).first();
  if (recent.n >= 5) return json({ error: "rate_limited" }, 429);
  await env.DB.prepare(
    "INSERT INTO shipsite_contact_messages (id, name, email, topic, message, ip, created_at_ms) VALUES (?,?,?,?,?,?,?)"
  ).bind(crypto.randomUUID(), name || null, email, topic || null, message, ip, Date.now()).run();
  return json({ ok: true });
}

async function handleAuthMe(request, env) {
  const session = await readSession(request, env);
  if (!session) return json({ user: null });
  const user = await env.DB.prepare(
    "SELECT sub, email, name, picture FROM shipsite_users WHERE sub=?"
  ).bind(session.user_sub).first();
  if (!user) return json({ user: null });
  const plan = await activePlan(env, session);
  return json({
    user: { sub: user.sub, email: user.email, name: user.name, picture: user.picture },
    plan: plan ? { tier: plan.tier, period: plan.period, current_period_end_ms: plan.current_period_end_ms } : { tier: "free" },
  });
}

async function handleAuthLogout(request, env) {
  const session = await readSession(request, env);
  if (!session) return json({ error: "auth_required" }, 401);
  await env.DB.prepare("DELETE FROM shipsite_sessions WHERE id=?").bind(session.id).run();
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Set-Cookie": "shipsite_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax",
    },
  });
}

// Server-only events (owner-accounts.md): only the payment handler writes
// these, straight into shipsite_events with an "evs_" id. A browser POST
// carrying one of these names is refused with 400 and stores nothing.
const SERVER_ONLY_EVENTS = new Set([
  "purchase", "refund", "paid_task", "checkout_started",
  "checkout_completed", "checkout_expired", "payment_failed",
]);

async function handleSiteEvents(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body;
  try { body = await request.json(); } catch { return json({ error: "invalid_body" }, 400); }
  const name = typeof body?.name === "string" ? body.name : "";
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(name)) return json({ error: "invalid_name" }, 400);
  if (SERVER_ONLY_EVENTS.has(name)) return json({ error: "server_only_event" }, 400);
  const path = typeof body?.path === "string" ? body.path.slice(0, 512) : "/";
  let props = body?.props;
  if (props === null || typeof props !== "object" || Array.isArray(props)) props = {};
  // Probe and QA-visit events are marked even if the page missed the flag;
  // Shipsite never counts them.
  if (request.headers.get("x-shipsite-probe") === "1" || request.headers.has("x-shipsite-qa-visit")) {
    props = { ...props, probe: 1 };
  }
  // Aggregate mode sends no sid: never retain one the page did not send.
  const sid = typeof body?.sid === "string" && /^[0-9a-f]{16}$/.test(body.sid) ? body.sid : null;
  // Modest per-visitor rate limit (the contact form's pattern).
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const since = Date.now() - 300000;
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE ip=? AND created_at_ms>?"
  ).bind(ip, since).first();
  if ((recent?.n ?? 0) >= 120) return json({ error: "rate_limited" }, 429);
  const id = "evt_" + [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
  await env.DB.prepare(
    "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?,?,?,?,?,?)"
  ).bind(id, name, path, JSON.stringify(props), new Date().toISOString(), sid).run();
  return json({ ok: true });
}

export async function handleApi(request, env, url) {
  // Match /api routes with or without a trailing slash: an /api address is
  // never 308-redirected like a page (transport rules), so a link written
  // with a slash must reach the same handler — otherwise a visitor clicking
  // it gets the raw fallthrough 404 JSON instead of the handler's own
  // page-grade answer (pageIfNavigation's redirect).
  const path = url.pathname.length > 1 && url.pathname.endsWith("/")
    ? url.pathname.replace(/\/+$/, "")
    : url.pathname;
  if (path === "/api/auth/config" || path === "/api/auth/google/start" || path === "/api/auth/google/callback") {
    // The kit answers only with bridge bindings present; without them it
    // returns null and the legacy state serves: sign-in not ready.
    const kitResponse = await handleShipsiteAuth(request, env);
    if (kitResponse) return kitResponse;
    if (path === "/api/auth/config") return json({ sign_in_ready: false, unified_broker: false });
    return json({ error: "auth_not_configured" }, 503);
  }
  if (path === "/api/auth/me") return handleAuthMe(request, env);
  if (path === "/api/auth/logout") return handleAuthLogout(request, env);
  if (path === "/api/pay/status") return handlePayStatus(request, env);
  if (path === "/api/pay/checkout") return pageIfNavigation(request, await handlePayCheckout(request, env));
  if (path === "/api/pay/return") return handlePayReturn(request, env);
  if (path === "/api/pay/webhook") return handlePayWebhook(request, env);
  if (path === "/api/pay/plan") return handlePayPlan(request, env);
  if (path === "/api/pay/portal") {
    const response = await handlePayPortal(request, env);
    // A browser navigation from a signed-out visitor goes to sign-in and comes
    // back to the portal, not to a raw error page.
    if (response.status === 401 && navigationToPage(request)) {
      return Response.redirect(`${url.origin}/api/auth/google/start?returnTo=${encodeURIComponent("/api/pay/portal")}`, 303);
    }
    return pageIfNavigation(request, response);
  }
  if (path === "/api/_site/contact") return handleContact(request, env);
  if (path === "/api/_site/events") return handleSiteEvents(request, env);
  return json({ error: "not_found" }, 404);
}
