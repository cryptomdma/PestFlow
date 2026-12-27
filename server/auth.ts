import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import type { Express, RequestHandler, Response } from "express";
import { pool } from "./db";
import { UserError, userStorage, createOrgScopedStorage, type IStorage } from "./storage";
import { SETUP_PASSWORD, verifyPassword } from "./password";
import { DEV_SESSION_SECRET } from "./production-start";
import { createRateLimiter } from "./rate-limit";
import { kickOutboxWorker } from "./jobs/outbox-worker";
import { USER_ERROR_CODES } from "@shared/technicians";
import { z } from "zod";
import { FORGOT_PASSWORD_ANSWER, LOGIN_ERROR_CODES, LOGIN_RATE_LIMITS } from "@shared/user-login";
import { getOrgTimeZone } from "@shared/org-time";
import { can, getPermissionMatrix, type Permission } from "@shared/permissions";
import type { User } from "@shared/schema";

declare global {
  namespace Express {
    // eslint-disable-next-line @typescript-eslint/no-empty-interface
    interface User extends Omit<import("@shared/schema").User, "passwordHash"> {}
    interface Request {
      storage: IStorage;
    }
  }
}

function sanitizeUser(user: User): Express.User {
  const { passwordHash, ...rest } = user;
  return rest;
}

passport.use(
  new LocalStrategy({ usernameField: "email", passwordField: "password" }, async (email, password, done) => {
    try {
      const user = await userStorage.getUserByEmail(email.trim().toLowerCase());
      if (!user || user.status !== "active") {
        return done(null, false, { message: "Invalid email or password" });
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        return done(null, false, { message: "Invalid email or password" });
      }

      // Pass 56 (C5.9): the setup password is in the repository, so in
      // production it opens nothing; the boot log prints a link instead
      // (server/user-login-bootstrap.ts).
      if (process.env.NODE_ENV === "production" && password === SETUP_PASSWORD) {
        return done(null, false, { message: "This login still has the password the software came with, which does not work here. Set a new one with a link from your office, \"Forgot password?\" or the server's log." });
      }

      // A login from before Pass 56 whose password was never recorded: it works, so it has one.
      if (!user.passwordSetAt) {
        await userStorage.recordPasswordSet(user.id);
        user.passwordSetAt = new Date();
      }

      return done(null, sanitizeUser(user));
    } catch (err) {
      return done(err as Error);
    }
  }),
);

passport.serializeUser((user, done) => {
  done(null, (user as Express.User).id);
});

passport.deserializeUser(async (id: string, done) => {
  try {
    const user = await userStorage.getUser(id);
    // Pass 56 (C5.9): a login turned off while signed in is signed out on the next request.
    if (!user || user.status !== "active") {
      return done(null, false);
    }

    done(null, sanitizeUser(user));
  } catch (err) {
    done(err as Error);
  }
});

export function setupAuth(app: Express) {
  const PgSession = connectPgSimple(session);

  app.set("trust proxy", 1);
  app.use(
    session({
      store: new PgSession({ pool, tableName: "session" }),
      secret: process.env.SESSION_SECRET || DEV_SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: 1000 * 60 * 60 * 24 * 7,
      },
    }),
  );
  app.use(passport.initialize());
  app.use(passport.session());
}

export const requireAuth: RequestHandler = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }

  return res.status(401).json({ message: "Authentication required" });
};

// Must run after requireAuth - relies on req.user already being populated.
// Each request gets its own DatabaseStorage instance scoped to the logged-in
// user's org, so every query that instance runs is filtered by that org with
// no per-call chance of passing the wrong id.
export const attachOrgStorage: RequestHandler = (req, res, next) => {
  const orgId = req.user?.orgId;
  if (!orgId) {
    return res.status(403).json({ message: "User is not assigned to an organization" });
  }

  req.storage = createOrgScopedStorage(orgId);
  next();
};

// Must run after requireAuth. 403s if the logged-in user's role profile
// doesn't carry the given permission - `req.user.role` is a role profile's
// key and can() reads the registry server/role-profile-bootstrap.ts fills
// (Pass 37, C5.6). deserializeUser re-reads the users row on every request,
// so a profile edit or a reassignment takes effect on the user's next
// request without a new login.
export function requirePermission(permission: Permission): RequestHandler<any> {
  return (req, res, next) => {
    if (!req.user || !can(req.user.role, permission)) {
      return res.status(403).json({ message: "You don't have permission to perform this action" });
    }

    next();
  };
}

// Pass 56 (C5.9): in this process's memory, like the pay link's
// (server/rate-limit.ts). Only WRONG passwords count toward the sign-in limits.
const failuresPerEmail = createRateLimiter(LOGIN_RATE_LIMITS.failuresPerEmail);
const failuresPerIp = createRateLimiter(LOGIN_RATE_LIMITS.failuresPerIp);
const forgotPerEmail = createRateLimiter(LOGIN_RATE_LIMITS.forgotPerEmail);
const forgotPerIp = createRateLimiter(LOGIN_RATE_LIMITS.forgotPerIp);

const forgotPasswordSchema = z.object({ email: z.string().trim().min(1).max(200) }).strict();
const changePasswordSchema = z.object({ currentPassword: z.string().max(1000), newPassword: z.string().max(1000) }).strict();

const tooManyTries = (res: Response) =>
  res.status(429).json({ code: LOGIN_ERROR_CODES.RATE_LIMITED, message: "Too many tries. Please wait 15 minutes and try again, or use \"Forgot password?\"." });

export function registerAuthRoutes(app: Express) {
  app.post("/api/auth/login", (req, res, next) => {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const ip = req.ip || "unknown";
    if (failuresPerEmail.isExhausted(email) || failuresPerIp.isExhausted(ip)) {
      return tooManyTries(res);
    }
    passport.authenticate(
      "local",
      (err: Error | null, user: Express.User | false, info: { message?: string } | undefined) => {
        if (err) return next(err);
        if (!user) {
          failuresPerEmail.consume(email);
          failuresPerIp.consume(ip);
          return res.status(401).json({ message: info?.message || "Invalid email or password" });
        }

        req.logIn(user, (loginErr) => {
          if (loginErr) return next(loginErr);
          // Pass 37 (C5.6): the org's role profiles ride along so the
          // client fills its permission registry before its first render
          // (client/src/hooks/use-auth.ts) - the same shape /api/auth/me answers.
          return res.json({ ...user, roleProfiles: getPermissionMatrix(), orgTimeZone: getOrgTimeZone() });
        });
      },
    )(req, res, next);
  });

  app.post("/api/auth/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      req.session.destroy(() => {
        res.clearCookie("connect.sid");
        res.status(204).end();
      });
    });
  });

  // Pass 56 (C5.9): "Forgot password?" on the sign-in page. ONE answer for
  // every address, given before anything is looked up, so neither the words
  // nor the time say who has a login here. An address with an active login is
  // emailed a link through that organization's own provider; anything else -
  // an unknown address, a login turned off, no provider - sends nothing.
  app.post("/api/auth/forgot-password", (req, res) => {
    const parsed = forgotPasswordSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: "Enter your email address." });
    if (!forgotPerIp.consume(req.ip || "unknown")) {
      return res.status(429).json({ code: LOGIN_ERROR_CODES.RATE_LIMITED, message: "Too many tries. Please wait an hour and try again, or ask your office for a link." });
    }
    res.json({ message: FORGOT_PASSWORD_ANSWER });
    const email = parsed.data.email.toLowerCase();
    if (!forgotPerEmail.consume(email)) return;
    void (async () => {
      const user = await userStorage.getUserByEmail(email);
      if (!user || user.status !== "active" || !user.orgId) return;
      if (await createOrgScopedStorage(user.orgId).requestPasswordReset(user.id)) kickOutboxWorker();
    })().catch((error) => console.error("Forgot password error:", error instanceof Error ? error.message : error));
  });

  // Changing one's own password: any signed-in user, the current one asked for.
  app.post("/api/auth/change-password", requireAuth, async (req, res, next) => {
    const parsed = changePasswordSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: "Enter your current password and a new one." });
    const user = req.user!;
    if (failuresPerEmail.isExhausted(user.email)) return tooManyTries(res);
    try {
      await createOrgScopedStorage(user.orgId).changeOwnPassword(user.id, parsed.data.currentPassword, parsed.data.newPassword, req.sessionID);
      res.status(204).end();
    } catch (error) {
      if (!(error instanceof UserError)) return next(error);
      if (error.code === USER_ERROR_CODES.PASSWORD_WRONG && error.status === 400) failuresPerEmail.consume(user.email);
      res.status(error.status).json({ code: error.code, message: error.message });
    }
  });

  app.get("/api/auth/me", (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    // Pass 37 (C5.6): the user plus `roleProfiles` - the org's active role
    // profiles (key, name, order, permissions) as the server's registry holds
    // them, so the client's can() reads the same matrix. Refetched when the
    // Roles / Users cards write (they invalidate this read).
    res.json({ ...req.user, roleProfiles: getPermissionMatrix(), orgTimeZone: getOrgTimeZone() });
  });
}
