"use server";

import db from "../index";
import { users } from "../schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { getAdminSession } from "../lib/adminSession";
import { writeAuditLog } from "../lib/audit";

export async function getUsers() {
  const session = await getAdminSession();
  if (session?.role !== "super_admin") throw new Error("Forbidden");
  return db.select({ id: users.id, username: users.username, email: users.email, role: users.role, createdAt: users.createdAt }).from(users);
}

export async function createUser(input: { username: string; email: string; password: string; role: "admin" | "super_admin" }) {
  let stage = "authorization";
  try {
    const session = await getAdminSession();
    if (session?.role !== "super_admin") return { ok: false as const, message: "You do not have permission to create users." };
    if (!input || typeof input !== "object") return { ok: false as const, message: "Enter the new user details." };
    if (typeof input.username !== "string" || !input.username.trim() || input.username.trim().length > 100) return { ok: false as const, message: "Username must be between 1 and 100 characters." };
    if (typeof input.email !== "string" || input.email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) return { ok: false as const, message: "Enter a valid email address." };
    if (typeof input.password !== "string" || input.password.length < 12 || input.password.length > 1024) return { ok: false as const, message: "Password must be between 12 and 1,024 characters." };
    if (input.role !== "admin" && input.role !== "super_admin") return { ok: false as const, message: "Choose a valid user role." };

    stage = "password_hash";
    const hash = await bcrypt.hash(input.password, 12);
    stage = "database_insert";
    const [user] = await db.insert(users).values({
      username: input.username.trim(),
      email: input.email.trim().toLowerCase(),
      passwordHash: hash,
      role: input.role,
    }).returning({ id: users.id, username: users.username, email: users.email, role: users.role });
    if (!user) return { ok: false as const, message: "The user could not be created. Please try again." };

    stage = "audit_log";
    try {
      await writeAuditLog("CREATE_USER", "user", user.id, `Created user "${user.username}" (${user.role})`, session.id);
    } catch (error) {
      const auditError = error as { name?: unknown; code?: unknown };
      console.error("[admin/users] create audit log failed", {
        name: typeof auditError?.name === "string" ? auditError.name : "UnknownError",
        code: typeof auditError?.code === "string" ? auditError.code : undefined,
      });
    }
    return { ok: true as const, user };
  } catch (error) {
    const dbError = error as { name?: unknown; code?: unknown; cause?: { code?: unknown } };
    const code = dbError.code ?? dbError.cause?.code;
    if (String(code) === "23505") return { ok: false as const, message: "That username or email is already in use." };
    console.error("[admin/users] create failed", {
      stage,
      name: typeof dbError?.name === "string" ? dbError.name : "UnknownError",
      code: typeof code === "string" ? code : undefined,
    });
    return { ok: false as const, message: "Unable to create the user right now. Please try again." };
  }
}
export async function deleteUser(id: number) {
  const session = await getAdminSession();
  if (session?.role !== "super_admin") throw new Error("Forbidden");
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid user id");
  if (session.id === id) throw new Error("Cannot delete yourself");

  const [user] = await db.delete(users).where(eq(users.id, id)).returning();
  if (!user) throw new Error("User not found");
  await writeAuditLog("DELETE_USER", "user", id, `Deleted user "${user.username}"`, session.id);
  return user;
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (typeof currentPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 12 || newPassword.length > 1024) throw new Error("New password must be between 12 and 1024 characters");

  const [user] = await db.select().from(users).where(eq(users.id, session.id));
  if (!user) throw new Error("User not found");

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) throw new Error("Current password is incorrect");

  const hash = await bcrypt.hash(newPassword, 12);
  await db.update(users).set({ passwordHash: hash }).where(eq(users.id, session.id));
  await writeAuditLog("CHANGE_PASSWORD", "user", session.id, "Password changed", session.id);
}
