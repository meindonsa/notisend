import type { MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 10;

// Purge périodique des fenêtres expirées pour éviter que la Map grossisse indéfiniment.
setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of rateLimitStore) {
        if (now >= entry.resetAt) rateLimitStore.delete(key);
    }
}, WINDOW_MS).unref();

// À placer après apiKeyAuth : la clé utilisée comme identifiant est alors forcément
// valide, ce qui empêche de contourner la limite en changeant de clé à chaque requête.
export const rateLimit: MiddlewareHandler = async (c, next) => {
    const key = c.req.header("x-api-key") ?? "unknown";
    const now = Date.now();

    const entry = rateLimitStore.get(key);
    if (entry && now < entry.resetAt) {
        entry.count++;
        if (entry.count > MAX_REQUESTS) {
            return c.json({ error: "Trop de requêtes, veuillez réessayer plus tard" }, 429);
        }
    } else {
        rateLimitStore.set(key, { count: 1, resetAt: now + WINDOW_MS });
    }

    await next();
};

export const securityHeaders: MiddlewareHandler = async (c, next) => {
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Content-Security-Policy", "default-src 'none'");
    c.header("X-XSS-Protection", "1; mode=block");
    c.header("Referrer-Policy", "no-referrer");
    c.header("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
    await next();
};

// bodyLimit vérifie content-length et compte aussi les octets réellement lus
// (corps envoyés en chunked sans content-length).
export const maxBodySize: MiddlewareHandler = bodyLimit({
    maxSize: 1_000_000,
    onError: (c) => c.json({ error: "Payload trop volumineux" }, 413),
});
