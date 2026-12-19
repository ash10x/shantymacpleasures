import { Suspense } from "react";
import TrackOrderClient from "./TrackOrderClient";

export const metadata = {
  title: "Track Your Order — ShantyMac Pleasures",
};

export default function TrackOrderPage() {
  return (
    <Suspense fallback={null}>
      <TrackOrderClient />
    </Suspense>
  );
}