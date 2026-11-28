import React from "react";
import CartView from "@/components/cart/cart-view";

export const metadata = {
  title: "Shopping Cart | Checkout",
  description:
    "Review your cart items and complete payment securely with Paymob.",
};

export default function CartPage() {
  return (
    <main className="min-h-screen bg-gray-50/40">
      <CartView />
    </main>
  );
}
