"use server";

import db from "../index";
import { faqs } from "../schema";
import { asc, eq } from "drizzle-orm";
import { getAdminSession } from "../lib/adminSession";
import { writeAuditLog } from "../lib/audit";

export type FaqInput = {
  question: string;
  answer: string;
  displayOrder: number;
  active: boolean;
};

function validateInput(input: FaqInput) {
  const question = typeof input.question === "string" ? input.question.trim() : "";
  const answer = typeof input.answer === "string" ? input.answer.trim() : "";
  if (question.length < 1 || question.length > 255) throw new Error("Question must be 1–255 characters");
  if (answer.length < 1 || answer.length > 5000) throw new Error("Answer must be 1–5000 characters");
  if (!Number.isSafeInteger(input.displayOrder) || input.displayOrder < 0 || input.displayOrder > 1_000_000) throw new Error("Display order must be a valid whole number");
  return { question, answer, displayOrder: input.displayOrder, active: input.active === true };
}

export async function getFaqs() {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  return db.select().from(faqs).orderBy(asc(faqs.displayOrder), asc(faqs.id));
}

export async function createFaq(input: FaqInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const values = validateInput(input);
  const [faq] = await db.insert(faqs).values(values).returning();
  await writeAuditLog("CREATE_FAQ", "faq", faq.id, `Created FAQ "${values.question}"`, session.id);
  return faq;
}

export async function updateFaq(id: number, input: FaqInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid FAQ id");
  const values = validateInput(input);
  const [faq] = await db.update(faqs).set({ ...values, updatedAt: new Date() }).where(eq(faqs.id, id)).returning();
  if (!faq) throw new Error("FAQ not found");
  await writeAuditLog("UPDATE_FAQ", "faq", id, `Updated FAQ "${values.question}"`, session.id);
  return faq;
}

export async function toggleFaq(id: number, active: boolean) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1 || typeof active !== "boolean") throw new Error("Invalid FAQ update");
  const [faq] = await db.update(faqs).set({ active, updatedAt: new Date() }).where(eq(faqs.id, id)).returning();
  if (!faq) throw new Error("FAQ not found");
  await writeAuditLog("TOGGLE_FAQ", "faq", id, `FAQ "${faq.question}" ${active ? "enabled" : "disabled"}`, session.id);
  return faq;
}

export async function deleteFaq(id: number) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid FAQ id");
  const [faq] = await db.delete(faqs).where(eq(faqs.id, id)).returning();
  if (!faq) throw new Error("FAQ not found");
  await writeAuditLog("DELETE_FAQ", "faq", id, `Deleted FAQ "${faq.question}"`, session.id);
  return faq;
}
