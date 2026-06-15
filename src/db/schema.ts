import { pgTable, serial, text, boolean, timestamp, integer } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").unique(), // Firebase Auth UID (for Google login fallback if used)
  username: text("username").notNull().unique(), // Unique login identifier
  password: text("password").notNull(), // Ssh-hashed or plain password (as used in standard)
  name: text("name").notNull(), // Display name
  isAdmin: boolean("is_admin").default(false).notNull(), // Admin role
  isSuspended: boolean("is_suspended").default(false).notNull(), // Suspension status
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const groups = pgTable("groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cards = pgTable("cards", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  url: text("url").notNull(),
  title: text("title").notNull(),
  desc: text("desc").notNull(),
  groupName: text("group_name").notNull(),
  tags: text("tags").notNull(), // Stored as comma-separated tags or JSON
  completed: boolean("completed").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
