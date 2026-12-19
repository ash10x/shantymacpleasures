"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { verifyEmailToken } from "@/server/actions/customerAuth";
import Link from "next/link";

function Verify() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [msg, setMsg] = useState("Verifying…");
  useEffect(() => {
    verifyEmailToken(token).then((res) => {
      if ("error" in res) setMsg((res as { error?: string }).error ?? "Error");
      else setMsg("Your email has been verified.");
    });
  }, [token]);
  return (
    <main className="min-h-screen bg-[var(--cp-bg)] px-4 py-24 text-[var(--cp-text)]">
      <div className="mx-auto max-w-md text-center">
        <h1 className="text-2xl font-bold">Email Verification</h1>
        <p className="mt-4 text-sm">{msg}</p>
        <Link href="/account" className="mt-6 inline-block text-[var(--cp-primary)] underline">Go to account</Link>
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-8">Loading…</div>}>
      <Verify />
    </Suspense>
  );
}
