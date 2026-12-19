import { NextResponse } from "next/server";
import { getCustomerSession } from "@/server/lib/customerAuth";
import db from "@/server/index";
import { customers } from "@/server/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ customer: null }, { status: 401 });
  const [row] = await db.select({ firstName: customers.firstName, lastName: customers.lastName, email: customers.email }).from(customers).where(eq(customers.id, session.id)).limit(1);
  return NextResponse.json({ customer: { ...session, firstName: row?.firstName ?? "", lastName: row?.lastName ?? "", email: row?.email ?? session.email } });
}
