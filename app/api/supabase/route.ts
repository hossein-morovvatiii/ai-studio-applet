import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/db/index";
import { users, cards, groups } from "../../../src/db/schema";
import { eq, and, sql } from "drizzle-orm";

// Host-isolated, auto-seeding default credentials to avoid empty databases
const DEFAULT_SQL_USERS = [
  { id: 9991, uid: null, username: "admin", password: "admin", name: "مدیر سیستم", isAdmin: true, isSuspended: false },
  { id: 9992, uid: null, username: "editor", password: "editor", name: "ادیتور ارشد", isAdmin: false, isSuspended: false }
];

let isInitialized = false;

// Automatically handles table creation for Supabase so users don't need to run manual SQL migrations
async function ensureTablesAndDefaults() {
  if (!isInitialized) {
    try {
      // 1. Double check and create the 'users' table if it does not exist
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          uid TEXT UNIQUE,
          username TEXT NOT NULL UNIQUE,
          password TEXT NOT NULL,
          name TEXT NOT NULL,
          is_admin BOOLEAN DEFAULT FALSE NOT NULL,
          is_suspended BOOLEAN DEFAULT FALSE NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
        );
      `);

      // 2. Double check and create the 'groups' table if it does not exist
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS groups (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
        );
      `);

      // 3. Double check and create the 'cards' table if it does not exist
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS cards (
          id TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          url TEXT NOT NULL,
          title TEXT NOT NULL,
          "desc" TEXT NOT NULL,
          group_name TEXT NOT NULL,
          tags TEXT NOT NULL,
          completed BOOLEAN DEFAULT FALSE NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
        );
      `);

      isInitialized = true;
      console.log("Supabase/PostgreSQL database tables verified or successfully created.");
    } catch (err) {
      console.error("Warning: could not complete automatic table creation step", err);
    }
  }

  // Auto-seed default accounts
  try {
    const list = await db.select().from(users).limit(5);
    if (list.length === 0) {
      console.log("Database 'users' table is empty. Auto-seeding default users...");
      for (const du of DEFAULT_SQL_USERS) {
        await db.insert(users).values({
          id: du.id,
          uid: du.uid,
          username: du.username,
          password: du.password,
          name: du.name,
          isAdmin: du.isAdmin,
          isSuspended: du.isSuspended,
        }).onConflictDoNothing();
      }
    }
  } catch (err) {
    console.error("Failed to seed default users:", err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, payload, table } = body;

    // Read the current authenticated user's credentials from requests headers if present
    const usernameHeader = req.headers.get("x-user-username") || "";

    // 1. Ensure Postgres default users are seeded before handling any query
    await ensureTablesAndDefaults();

    // 2. Route traffic based on "table"
    const isUsersTable = table === "hossien_users";

    if (isUsersTable) {
      if (action === "fetch") {
        // Retrieve the entire list of users from Cloud SQL PostgreSQL
        const allUsers = await db.select().from(users);
        const mappedUsers = allUsers.map(u => ({
          id: u.id.toString(),
          username: u.username,
          password: u.password,
          name: u.name,
          is_admin: u.isAdmin,
          is_suspended: u.isSuspended,
          created_at: u.createdAt,
        }));

        return NextResponse.json({ success: true, data: mappedUsers });
      }

      if (action === "upsert") {
        const { id, username, password, name, is_admin, is_suspended } = payload;
        
        // Find existing user by ID (represented as string in frontend, need integer)
        let userIdNum = parseInt(id);
        let exists = false;
        
        if (!isNaN(userIdNum)) {
          const checkUser = await db.select().from(users).where(eq(users.id, userIdNum));
          if (checkUser.length > 0) exists = true;
        }

        if (exists && !isNaN(userIdNum)) {
          // Update user
          await db.update(users)
            .set({
              username: username,
              password: password,
              name: name,
              isAdmin: !!is_admin,
              isSuspended: !!is_suspended,
            })
            .where(eq(users.id, userIdNum));
            
          return NextResponse.json({ success: true, data: payload });
        } else {
          // Insert new user
          const result = await db.insert(users)
            .values({
              username: username,
              password: password,
              name: name,
              isAdmin: !!is_admin,
              isSuspended: !!is_suspended,
            })
            .returning();
            
          const saved = result[0];
          return NextResponse.json({
            success: true,
            data: {
              id: saved.id.toString(),
              username: saved.username,
              password: saved.password,
              name: saved.name,
              is_admin: saved.isAdmin,
              is_suspended: saved.isSuspended,
              created_at: saved.createdAt,
            }
          });
        }
      }

      if (action === "delete") {
        const { id } = payload;
        const userIdNum = parseInt(id);
        if (!isNaN(userIdNum)) {
          await db.delete(users).where(eq(users.id, userIdNum));
          return NextResponse.json({ success: true });
        }
        return NextResponse.json({ success: false, error: "INVALID_ID" });
      }
    }

    // Default table: "cards" / Videos
    // To implement Workspace Partitioning: "میخوام هرکاربری مدیر ثبت میکنه workspace خودش رو داشته باشه و تمامی ویدیو هاش رو یوزر خودش ثبت بشه"
    // We MUST filter and fetch ONLY cards belonging to the logged-in user!
    
    // Resolve logged in user from headers
    if (!usernameHeader) {
      // If no user is identified, we'll return mock/safe mode
      console.warn("No x-user-username header passed to /api/supabase");
    }

    // Lookup user in DB to find their integer ID
    let currentDbUser = null;
    if (usernameHeader) {
      const userResult = await db.select().from(users).where(eq(users.username, usernameHeader));
      if (userResult.length > 0) {
        currentDbUser = userResult[0];
      }
    }

    // Default/fallback user is the default admin if no header is found
    if (!currentDbUser) {
      const defaultAdmin = await db.select().from(users).where(eq(users.username, "admin"));
      if (defaultAdmin.length > 0) {
        currentDbUser = defaultAdmin[0];
      }
    }

    // If still no user, return empty or unauthorized
    if (!currentDbUser) {
      return NextResponse.json({ success: false, error: "USER_NOT_FOUND" });
    }

    const currentUserId = currentDbUser.id;

    if (action === "fetch") {
      // Load all cards created by THIS user (Workspace isolation!)
      const userCards = await db.select().from(cards).where(eq(cards.userId, currentUserId));
      
      const mapped = userCards.map(c => ({
        id: c.id,
        user_id: c.userId,
        url: c.url,
        title: c.title,
        description: c.desc,
        group_name: c.groupName,
        tags: c.tags,
        completed: c.completed,
        created_at: c.createdAt,
      }));

      return NextResponse.json({ success: true, data: mapped });
    }

    if (action === "upsert") {
      const { id, title, description, video_url, group_name, tags, completed, created_at } = payload;

      // Upsert card in database
      // Check if this card already exists in the Postgres DB
      const existing = await db.select().from(cards).where(eq(cards.id, id));
      
      if (existing.length > 0) {
        // Update
        await db.update(cards)
          .set({
            url: video_url || "",
            title: title || "",
            desc: description || "",
            groupName: group_name || "عمومی",
            tags: tags || "",
            completed: !!completed,
          })
          .where(and(eq(cards.id, id), eq(cards.userId, currentUserId)));
      } else {
        // Insert
        await db.insert(cards)
          .values({
            id: id,
            userId: currentUserId,
            url: video_url || "",
            title: title || "",
            desc: description || "",
            groupName: group_name || "عمومی",
            tags: tags || "",
            completed: !!completed,
          });
      }

      return NextResponse.json({ success: true, data: payload });
    }

    if (action === "delete") {
      const { id } = payload;
      await db.delete(cards).where(and(eq(cards.id, id), eq(cards.userId, currentUserId)));
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: "INVALID_ACTION" });
  } catch (error: any) {
    console.error("Database Proxy Error:", error);
    return NextResponse.json({
      success: false,
      error: "SERVER_ERROR",
      message: error.message || "An unexpected error occurred during Cloud SQL PostgreSQL operation"
    }, { status: 500 });
  }
}
