import db from "@/server/index";
import { faqs } from "@/server/schema";
import { asc, eq } from "drizzle-orm";

export type FaqItem = {
  id: number;
  question: string;
  answer: string;
  displayOrder: number;
};

export async function getPublicFaqs(): Promise<FaqItem[]> {
  try {
    const rows = await db
      .select({ id: faqs.id, question: faqs.question, answer: faqs.answer, displayOrder: faqs.displayOrder })
      .from(faqs)
      .where(eq(faqs.active, true))
      .orderBy(asc(faqs.displayOrder), asc(faqs.id));
    return rows;
  } catch {
    return [];
  }
}
