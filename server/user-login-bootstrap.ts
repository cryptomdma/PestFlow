import { sql } from "drizzle-orm";
import { db } from "./db";
import { PERMISSIONS } from "@shared/permissions";
import { SETUP_LINK_ACTOR_LABEL, describeLoginLinkTtl } from "@shared/user-login";
import { APP_BASE_URL_ENV, describeAppBaseUrlProblem } from "./app-base-url";
import { SETUP_PASSWORD, verifyPassword } from "./password";
import { createOrgScopedStorage } from "./storage";

const LOG = "[user-login-bootstrap]";

// Pass 56 (PLAN_ROADMAP_V2.md C5.9): `user_login_links` - the invite and
// password-reset links (shared/user-login.ts). Idempotent, run on every boot
// after the users table is whole. org_id is NOT NULL from the CREATE, so the
// table does not join TABLES_REQUIRING_ORG_ID; keys and indexes carry the
// names db:push gives them. Prints once, silent after.
export async function bootstrapUserLogins(): Promise<void> {
  const existing = await db.execute(sql`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_login_links'`);
  if (!existing.rows.length) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS user_login_links (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        user_id varchar NOT NULL CONSTRAINT user_login_links_user_id_users_id_fk REFERENCES users(id),
        purpose text NOT NULL,
        token_hash text NOT NULL,
        expires_at timestamp NOT NULL,
        email_message_id varchar,
        created_by_user_id varchar,
        created_by_label text,
        used_at timestamp,
        revoked_at timestamp,
        created_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log(`${LOG} created table user_login_links`);
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS user_login_links_token_hash_uidx ON user_login_links (token_hash)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS user_login_links_user_id_idx ON user_login_links (user_id)`);
}

// The way INTO a production server: nobody can sign in there with the setup
// password (server/auth.ts), so an organization where no active user with
// Manage Settings has a password of their own gets a one-time link for one of
// them, printed to the server's log - which only whoever runs the server
// reads. Every boot until someone uses it prints a new one and withdraws the
// last; afterwards this is silent. A dev boot never prints one.
export async function printSetupLinks(): Promise<void> {
  if (process.env.NODE_ENV !== "production") return;
  const managers = (
    await db.execute(sql`
      SELECT u.id, u.org_id, u.email, u.password_hash, u.password_set_at
      FROM users u
      JOIN role_profiles p ON p.org_id = u.org_id AND p.key = u.role AND p.is_active
      JOIN role_profile_permissions rp ON rp.profile_id = p.id AND rp.permission = ${PERMISSIONS.MANAGE_SETTINGS}
      WHERE u.status = 'active'
      ORDER BY u.org_id, u.created_at, u.id
    `)
  ).rows as Array<{ id: string; org_id: string; email: string; password_hash: string; password_set_at: Date | null }>;
  const canSignIn = new Set<string>();
  for (const manager of managers) {
    if (canSignIn.has(manager.org_id) || !manager.password_set_at) continue;
    if (!(await verifyPassword(SETUP_PASSWORD, manager.password_hash))) canSignIn.add(manager.org_id);
  }
  const handled = new Set<string>();
  for (const manager of managers) {
    if (canSignIn.has(manager.org_id) || handled.has(manager.org_id)) continue;
    handled.add(manager.org_id);
    const problem = describeAppBaseUrlProblem();
    if (problem) {
      console.warn(`${LOG} nobody can sign in yet and ${APP_BASE_URL_ENV} is ${problem}: set it in .env (PROJECT_MAP.md) and restart to get the link that sets the first password`);
      continue;
    }
    const link = await createOrgScopedStorage(manager.org_id).createUserLoginLink(manager.id, { userId: null, actorLabel: SETUP_LINK_ACTOR_LABEL });
    if (link) console.log(`${LOG} nobody can sign in yet. Set the password of ${manager.email} here (works once, good for ${describeLoginLinkTtl(link.purpose)}): ${link.loginLinkUrl}`);
  }
}
