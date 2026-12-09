import type { MiddlewareHandler } from "hono";
import { env } from "../config/env.js";
import crypto from "node:crypto";

function sha256(value: string): Buffer {
    return crypto.createHash("sha256").update(value, "utf8").digest();
}

// Comparer les empreintes garantit des buffers de même longueur (timingSafeEqual
// lève une exception sinon) et ne révèle pas la longueur de la clé attendue.
const expectedKeyHash = sha256(env.MAIL_API_KEY);

export const apiKeyAuth: MiddlewareHandler = async (c, next) => {
    const apiKey = c.req.header("x-api-key");

    if (!apiKey || !crypto.timingSafeEqual(sha256(apiKey), expectedKeyHash)) {
        return c.json({ error: "Unauthorized" }, 401);
    }

    await next();
};
