import React, { Suspense } from "react";
import CheckoutPageClient from "@/components/checkout/checkout-page-client";

export const metadata = {
  title: "Checkout | Paymob",
  description: "Complete card payment for your selected product.",
};

export default function CheckoutPage() {
  return (
    <main className="min-h-screen bg-gray-50/40">
      <Suspense fallback={null}>
        <CheckoutPageClient />
      </Suspense>
    </main>
  );
}
