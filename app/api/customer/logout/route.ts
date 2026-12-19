import { NextResponse } from "next/server";
import { clearCustomerCookie } from "@/server/lib/customerAuth";

export async function POST() {
  await clearCustomerCookie();
  return NextResponse.redirect(new URL("/", process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"));
}
