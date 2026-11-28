"use client";

import React, { useState } from "react";

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export default function PaymobCheckoutButton({ items }: { items: CartItem[] }) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePay = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);

      const res = await fetch("/api/paymob/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });

      const data = await res.json();
      if (!res.ok || !data?.checkoutUrl) {
        throw new Error(data?.error || "Unable to start Paymob payment");
      }

      window.location.href = data.checkoutUrl;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Payment error");
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handlePay}
        disabled={loading || items.length === 0}
        className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 disabled:opacity-50 transition cursor-pointer"
      >
        {loading ? "Redirecting to Paymob..." : "Pay with Paymob"}
      </button>
      {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
    </div>
  );
}
