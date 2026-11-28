"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import {
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  ArrowLeft,
  CreditCard,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import {
  CHECKOUT_UPDATED_EVENT,
  getCheckoutItemsFromStorage,
  saveCheckoutItemsToStorage,
  type StoredCheckoutItem,
} from "@/components/checkout/product-pay-button";

export type CartItem = StoredCheckoutItem;

export default function CartView({
  initialItems = [],
}: {
  initialItems?: CartItem[];
}) {
  const { userId, isLoaded } = useAuth();
  const scope = isLoaded ? (userId ? `user_${userId}` : "guest") : undefined;

  const [items, setItems] = useState<CartItem[]>(initialItems);
  const [retryCount, setRetryCount] = useState(0);
  const itemsRef = useRef<CartItem[]>(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    const syncItems = () => {
      const stored = getCheckoutItemsFromStorage(scope);
      if (stored.length > 0) {
        setItems(stored);
      } else {
        setItems(initialItems);
      }
    };

    const timer = window.setTimeout(syncItems, 0);
    window.addEventListener("storage", syncItems);
    window.addEventListener(CHECKOUT_UPDATED_EVENT, syncItems);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", syncItems);
      window.removeEventListener(CHECKOUT_UPDATED_EVENT, syncItems);
    };
  }, [initialItems, scope]);

  const updateQuantity = (id: string, delta: number) => {
    setItems((prev) => {
      const next = prev
        .map((item) =>
          item.id === id
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0);
      saveCheckoutItemsToStorage(next, scope);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveCheckoutItemsToStorage(next, scope);
      return next;
    });
  };

  const itemsSignature = useMemo(
    () => items.map((i) => `${i.id}:${i.price}:${i.quantity}`).join("|"),
    [items],
  );

  const activeKey = `${scope ?? "init"}:${itemsSignature}#${retryCount}`;

  const [iframeState, setIframeState] = useState<{
    key: string;
    url: string | null;
    error: string | null;
  }>({
    key: "",
    url: null,
    error: null,
  });

  useEffect(() => {
    if (!itemsSignature || itemsRef.current.length === 0) return;

    let active = true;

    const loadIframe = async () => {
      try {
        const res = await fetch("/api/paymob/iframe-checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: itemsRef.current }),
        });

        const data = await res.json();
        if (!active) return;

        if (!res.ok || !data?.iframeUrl) {
          throw new Error(data?.error || "Unable to load Paymob card frame");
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
          error: err instanceof Error ? err.message : "Payment error",
        });
      }
    };

    void loadIframe();

    return () => {
      active = false;
    };
  }, [itemsSignature, activeKey]);

  const isLoadingIframe = items.length > 0 && iframeState.key !== activeKey;
  const iframeUrl = iframeState.key === activeKey ? iframeState.url : null;
  const errorMsg = iframeState.key === activeKey ? iframeState.error : null;

  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <ShoppingBag className="h-6 w-6 text-emerald-700" />
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
            Shopping Cart & Checkout
          </h1>
        </div>

        <Link
          href="/pages/shop"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Continue Shopping
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center space-y-4">
          <p className="text-gray-600 text-sm font-medium">
            Your cart is currently empty.
          </p>
          <Link
            href="/pages/shop"
            className="inline-block px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* العمود الرئيسي: فريم إدخال البطاقة ثم قائمة المنتجات */}
          <div className="lg:col-span-2 space-y-6">
            {/* فريم بطاقة Paymob */}
            <div className="rounded-2xl border border-gray-200 bg-white p-4 md:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-gray-800">
                  <CreditCard className="h-4 w-4 text-emerald-700" />
                  Card Payment Frame
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                  <ShieldCheck className="h-4 w-4" />
                  Paymob Secure
                </span>
              </div>

              {isLoadingIframe ? (
                <div className="h-[520px] flex flex-col items-center justify-center gap-3 text-gray-500">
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
                  className="w-full h-[540px] rounded-xl border border-gray-100"
                  allow="payment"
                />
              ) : null}
            </div>

            {/* المنتجات المضافة */}
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-4"
                >
                  <div>
                    <h2 className="font-semibold text-gray-900">{item.name}</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {item.price.toFixed(2)} EGP each
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center rounded-lg border border-gray-200">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, -1)}
                        className="p-1.5 text-gray-600 hover:bg-gray-100 cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-3 text-sm font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, 1)}
                        className="p-1.5 text-gray-600 hover:bg-gray-100 cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ملخص الطلب */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 h-fit space-y-4">
            <h2 className="text-lg font-bold text-gray-900">Order Summary</h2>

            <div className="flex items-center justify-between text-sm text-gray-600">
              <span>Items ({items.reduce((s, i) => s + i.quantity, 0)})</span>
              <span>{subtotal.toFixed(2)} EGP</span>
            </div>

            <hr className="border-gray-100" />

            <div className="flex items-center justify-between text-base font-bold text-gray-900">
              <span>Total</span>
              <span>{subtotal.toFixed(2)} EGP</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
