/**
 * Operator command to change a user's role.
 *
 *   pnpm run authz:grant-admin <username|user id>
 *   pnpm run authz:revoke-admin <username|user id>
 *
 * Run it from an operator-controlled environment (e.g.
 * `docker compose run --rm app pnpm run authz:grant-admin alice`).
 */
import { db } from "@/lib/db";
import { USER_ROLES, type UserRole } from "@/lib/db/schema";
import { RoleChangeError, setUserRole } from "@/lib/auth/roles";

const [role, identifier] = process.argv.slice(2);

async function main() {
  if (!USER_ROLES.includes(role as UserRole) || !identifier) {
    console.error("Usage: set-role.ts <user|admin> <username|user id>");
    return 2;
  }

  try {
    const { user, changed } = await setUserRole(identifier, role as UserRole);
    console.info(
      changed
        ? `Role of ${user.username ?? user.id} set to ${user.role}`
        : `${user.username ?? user.id} already has the ${user.role} role`
    );
    return 0;
  } catch (error) {
    if (error instanceof RoleChangeError) {
      console.error(error.message);
      return 1;
    }
    throw error;
  } finally {
    await db.$client.end();
  }
}

// No top-level await: tsx runs this file as CommonJS (no "type": "module").
void main().then((code) => {
  process.exitCode = code;
});
