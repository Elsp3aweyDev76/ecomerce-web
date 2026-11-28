"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  CreditCard,
  ShieldCheck,
  ArrowLeft,
  Loader2,
  Trash2,
} from "lucide-react";
import {
  CHECKOUT_UPDATED_EVENT,
  getCheckoutItemsFromStorage,
  saveCheckoutItemsToStorage,
  type StoredCheckoutItem,
} from "./product-pay-button";

export type CheckoutItem = StoredCheckoutItem;

function loadInitialItems(
  searchParams: URLSearchParams,
  scope?: string,
): CheckoutItem[] {
  const fromStorage = getCheckoutItemsFromStorage(scope);
  if (fromStorage.length > 0) {
    return fromStorage;
  }

  const qId = searchParams.get("id");
  const qName = searchParams.get("name");
  const qPrice = Number(searchParams.get("price"));
  const qQty = Math.max(1, Number(searchParams.get("quantity")) || 1);

  if (qId && qName && Number.isFinite(qPrice) && qPrice > 0) {
    return [
      {
        id: qId,
        name: qName,
        price: qPrice,
        quantity: qQty,
      },
    ];
  }

  return [];
}

export default function CheckoutPageClient() {
  const searchParams = useSearchParams();
  const { userId, isLoaded } = useAuth();
  const scope = isLoaded ? (userId ? `user_${userId}` : "guest") : undefined;

  const [items, setItems] = useState<CheckoutItem[]>(() =>
    loadInitialItems(searchParams, scope),
  );
  const [retryCount, setRetryCount] = useState<number>(0);
  const itemsRef = useRef<CheckoutItem[]>(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    const syncFromStorage = () => {
      const next = loadInitialItems(searchParams, scope);
      setItems(next);
    };

    const timer = window.setTimeout(syncFromStorage, 0);
    window.addEventListener("storage", syncFromStorage);
    window.addEventListener(CHECKOUT_UPDATED_EVENT, syncFromStorage);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", syncFromStorage);
      window.removeEventListener(CHECKOUT_UPDATED_EVENT, syncFromStorage);
    };
  }, [searchParams, scope]);

  const itemsSignature = useMemo(
    () => items.map((i) => `${i.id}:${i.price}:${i.quantity}`).join("|"),
    [items],
  );

  const [iframeState, setIframeState] = useState<{
    key: string;
    url: string | null;
    error: string | null;
  }>({
    key: "",
    url: null,
    error: null,
  });

  const activeKey = `${scope ?? "init"}:${itemsSignature}#${retryCount}`;

  useEffect(() => {
    if (!itemsSignature || itemsRef.current.length === 0) return;

    let active = true;

    const fetchIframe = async () => {
      try {
        const res = await fetch("/api/paymob/iframe-checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: itemsRef.current }),
        });

        const data = await res.json();
        if (!active) return;

        if (!res.ok || !data?.iframeUrl) {
          throw new Error(data?.error || "Unable to load card payment frame");
        }

        setIframeState({
          key: activeKey,
          url: String(data.iframeUrl),
          error: null,
        });
      } catch (err) {
        if (!active) return;
        setIframeState({
          key: activeKey,
          url: null,
          error: err instanceof Error ? err.message : "Payment init error",
        });
      }
    };

    void fetchIframe();

    return () => {
      active = false;
    };
  }, [itemsSignature, activeKey]);

  const isLoadingIframe = items.length > 0 && iframeState.key !== activeKey;
  const iframeUrl = iframeState.key === activeKey ? iframeState.url : null;
  const errorMsg = iframeState.key === activeKey ? iframeState.error : null;

  const handleRemoveItem = (id: string) => {
    const next = items.filter((item) => item.id !== id);
    saveCheckoutItemsToStorage(next, scope);
    setItems(next);
  };

  const totalAmount = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-gray-700 font-medium">
          No product was selected for payment.
        </p>
        <Link
          href="/pages/shop"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          Go to Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <CreditCard className="h-6 w-6 text-emerald-700" />
          <h1 className="text-2xl font-bold text-gray-900">Card Checkout</h1>
        </div>

        <Link
          href="/pages/shop"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Shop
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Card Iframe First */}
        <div className="lg:col-span-2 rounded-2xl border border-gray-200 bg-white p-4 md:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <span className="text-sm font-semibold text-gray-800">
              Card Payment Frame
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
              <ShieldCheck className="h-4 w-4" />
              Secure Payment
            </span>
          </div>

          {isLoadingIframe ? (
            <div className="h-[540px] flex flex-col items-center justify-center gap-3 text-gray-500">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
              <p className="text-sm">Loading card form...</p>
            </div>
          ) : errorMsg ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center space-y-3">
              <p className="text-sm text-red-700 font-medium">{errorMsg}</p>
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : iframeUrl ? (
            <iframe
              src={iframeUrl}
              title="Paymob Card Payment"
              className="w-full h-[560px] rounded-xl border border-gray-100"
              allow="payment"
            />
          ) : null}
        </div>

        {/* Selected Product Summary */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-gray-900">Selected Items</h2>

          <div className="space-y-2.5 text-sm">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 text-gray-800"
              >
                <span className="truncate">
                  {item.name} × {item.quantity}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-semibold">
                    {(item.price * item.quantity).toFixed(2)} EGP
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="p-1 text-red-500 hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <hr className="border-gray-100" />

          <div className="flex items-center justify-between text-base font-bold text-gray-900">
            <span>Total</span>
            <span>{totalAmount.toFixed(2)} EGP</span>
          </div>
        </div>
      </div>
    </div>
  );
}
