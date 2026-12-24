import type { Express, Request, Response, NextFunction } from "express";
import { ZodError, z } from "zod";
import {
  LOGIN_ERROR_CODES,
  LOGIN_LINK_GENERIC_MESSAGE,
  LOGIN_LINK_PUBLIC_PREFIX,
  LOGIN_LINK_TOKEN_PATTERN,
  LOGIN_RATE_LIMITS,
  SET_PASSWORD_PAGE_PREFIX,
} from "@shared/user-login";
import { USER_ERROR_CODES } from "@shared/technicians";
import { hashPayLinkToken } from "./pay-link-token";
import { createRateLimiter } from "./rate-limit";
import { UserError, createOrgScopedStorage, findUserLoginLinkOrgId, type IStorage } from "./storage";

// Pass 56 (PLAN_ROADMAP_V2.md C5.9): the public side of an invite or a
// password reset, built like the pay link's (server/public-pay-routes.ts) -
// outside /api because the person has no session yet; the token in the path is
// the credential and its hash finds the organization.
//
//   GET  /public/login-link/:token   whose link it is (PublicLoginLinkView)
//   POST /public/login-link/:token   { password } - set it, spend the link and sign in
//
// Every link that opens nothing gets one answer: 404 with a message that
// names nobody. Limits per IP (shared/user-login.ts). The token never reaches
// stdout, and the answers and the page are no-store / no-referrer / noindex.

const perIpLimiter = createRateLimiter(LOGIN_RATE_LIMITS.linkPerIp);
const unknownPerIpLimiter = createRateLimiter(LOGIN_RATE_LIMITS.unknownLinkPerIp);

const setPasswordSchema = z.object({ password: z.string().max(1000) }).strict();

function setPrivateHeaders(res: Response): void {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
}

function publicLoginRoute(action: (context: { storage: IStorage; tokenHash: string; req: Request; res: Response }) => Promise<"not_found" | void>) {
  return async (req: Request, res: Response) => {
    const startedAt = Date.now();
    res.on("finish", () => {
      const time = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
      console.log(`${time} [express] ${req.method} ${LOGIN_LINK_PUBLIC_PREFIX}[token] ${res.statusCode} in ${Date.now() - startedAt}ms`);
    });
    setPrivateHeaders(res);
    const ip = req.ip || "unknown";
    const notFound = () => {
      unknownPerIpLimiter.consume(ip);
      res.status(404).json({ code: USER_ERROR_CODES.LINK_NOT_FOUND, message: LOGIN_LINK_GENERIC_MESSAGE });
    };
    try {
      if (unknownPerIpLimiter.isExhausted(ip) || !perIpLimiter.consume(ip)) {
        res.status(429).json({ code: LOGIN_ERROR_CODES.RATE_LIMITED, message: "Too many tries. Please wait a few minutes and try again." });
        return;
      }
      const token = String(req.params.token ?? "");
      const tokenHash = LOGIN_LINK_TOKEN_PATTERN.test(token) ? hashPayLinkToken(token) : null;
      const orgId = tokenHash ? await findUserLoginLinkOrgId(tokenHash) : null;
      if (!tokenHash || !orgId) return notFound();
      if ((await action({ storage: createOrgScopedStorage(orgId), tokenHash, req, res })) === "not_found") return notFound();
    } catch (e: unknown) {
      if (res.headersSent) return;
      if (e instanceof ZodError) {
        res.status(400).json({ message: "The request was not understood." });
        return;
      }
      if (e instanceof UserError) {
        if (e.code === USER_ERROR_CODES.LINK_NOT_FOUND) return notFound();
        res.status(e.status).json({ code: e.code, message: e.message });
        return;
      }
      console.error("Login link error:", e instanceof Error ? e.message : e);
      res.status(500).json({ message: "Something went wrong. Please try again." });
    }
  };
}

export function registerPublicLoginRoutes(app: Express): void {
  // The page itself is the SPA shell served by the catch-all; these headers ride on it.
  app.use(SET_PASSWORD_PAGE_PREFIX.replace(/\/$/, ""), (_req: Request, res: Response, next: NextFunction) => {
    setPrivateHeaders(res);
    next();
  });

  app.get(
    `${LOGIN_LINK_PUBLIC_PREFIX}:token`,
    publicLoginRoute(async ({ storage, tokenHash, res }) => {
      const view = await storage.getPublicLoginLink(tokenHash);
      if (!view) return "not_found";
      res.json(view);
    }),
  );

  app.post(
    `${LOGIN_LINK_PUBLIC_PREFIX}:token`,
    publicLoginRoute(async ({ storage, tokenHash, req, res }) => {
      const { password } = setPasswordSchema.parse(req.body ?? {});
      const { passwordHash, ...user } = await storage.setPasswordWithLoginLink(tokenHash, password);
      // The person just proved the link and typed the password: they are signed in, on a new session.
      await new Promise<void>((resolve, reject) => req.logIn(user, (error) => (error ? reject(error) : resolve())));
      res.json({ ok: true });
    }),
  );
}
