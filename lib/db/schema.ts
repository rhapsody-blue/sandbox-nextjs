import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/**
 * Non-loginable owner of the tasks that existed before task ownership was
 * introduced. Created by migration `0001`; its issuer is not a real identity
 * provider, so no session can ever resolve to it.
 */
export const LEGACY_USER_ID = "00000000-0000-0000-0000-000000000000";

/**
 * Application users. A user is identified by the identity provider's
 * `(issuer, subject)` pair, while the rest of the schema references the
 * internal `id`, so switching identity providers (e.g. Keycloak to Cognito)
 * only requires relinking `issuer` / `subject`.
 */
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    issuer: text("issuer").notNull(),
    subject: text("subject").notNull(),
    username: text("username"),
    role: text("role").$type<UserRole>().notNull().default("user"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("users_issuer_subject_key").on(table.issuer, table.subject),
  ]
);

/**
 * Server-side login sessions. `id` is the SHA-256 hash (hex) of the random
 * token stored in the session cookie, so a leaked database row cannot be used
 * as a cookie. `idToken` is kept only as the `id_token_hint` for
 * RP-initiated logout.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    idToken: text("id_token"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Sliding idle expiry, extended on activity.
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    // Hard limit that activity cannot extend.
    absoluteExpiresAt: timestamp("absolute_expires_at", {
      withTimezone: true,
    }).notNull(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)]
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").$type<TaskStatus>().notNull().default("TODO"),
    priority: text("priority")
      .$type<TaskPriority>()
      .notNull()
      .default("MEDIUM"),
    dueDate: timestamp("due_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("tasks_owner_id_idx").on(table.ownerId)]
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type Task = typeof tasks.$inferSelect;
export type NewTask = typeof tasks.$inferInsert;
