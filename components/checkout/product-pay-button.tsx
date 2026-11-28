"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { CreditCard } from "lucide-react";

export interface ProductPayInput {
  id: string;
  name: string;
  price: number;
  quantity?: number;
}

export interface StoredCheckoutItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export const CHECKOUT_BASE_STORAGE_KEY = "paymob_selected_product";
export const ACTIVE_SCOPE_STORAGE_KEY = "paymob_active_checkout_scope";
export const CHECKOUT_UPDATED_EVENT = "paymob:checkout-updated";

let activeCheckoutScope = "guest";

export function setActiveCheckoutScope(userId?: string | null) {
  const nextScope = userId ? `user_${userId}` : "guest";
  activeCheckoutScope = nextScope;

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(ACTIVE_SCOPE_STORAGE_KEY, nextScope);
    } catch {
      // تجاهل أخطاء التخزين
    }
    try {
      window.dispatchEvent(new Event(CHECKOUT_UPDATED_EVENT));
    } catch {
      // تجاهل
    }
  }
}

export function getCheckoutStorageKey(scope?: string): string {
  let resolvedScope = scope || activeCheckoutScope || "guest";
  if (!scope && typeof window !== "undefined") {
    try {
      const savedScope = window.localStorage.getItem(ACTIVE_SCOPE_STORAGE_KEY);
      if (savedScope) resolvedScope = savedScope;
    } catch {
      // تجاهل
    }
  }
  return `${CHECKOUT_BASE_STORAGE_KEY}:${resolvedScope}`;
}

function parseItemsArray(raw: string | null): StoredCheckoutItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        const obj = item as Partial<StoredCheckoutItem>;
        return {
          id: String(obj.id ?? ""),
          name: String(obj.name ?? ""),
          price: Number(obj.price ?? 0),
          quantity: Math.max(1, Number(obj.quantity ?? 1) || 1),
        };
      })
      .filter(
        (item) =>
          item.id.length > 0 &&
          item.name.length > 0 &&
          Number.isFinite(item.price) &&
          item.price > 0,
      );
  } catch {
    return [];
  }
}

export function getCheckoutItemsFromStorage(
  scope?: string,
): StoredCheckoutItem[] {
  if (typeof window === "undefined") return [];
  const key = getCheckoutStorageKey(scope);

  try {
    const fromLocal = parseItemsArray(window.localStorage.getItem(key));
    if (fromLocal.length > 0) return fromLocal;
  } catch {
    // تجاهل
  }

  try {
    const fromSession = parseItemsArray(window.sessionStorage.getItem(key));
    if (fromSession.length > 0) return fromSession;
  } catch {
    // تجاهل
  }

  return [];
}

export function saveCheckoutItemsToStorage(
  nextItems: StoredCheckoutItem[],
  scope?: string,
): void {
  if (typeof window === "undefined") return;
  const key = getCheckoutStorageKey(scope);
  const serialized = JSON.stringify(nextItems);

  try {
    window.localStorage.setItem(key, serialized);
  } catch {
    // تجاهل
  }
  try {
    window.sessionStorage.setItem(key, serialized);
  } catch {
    // تجاهل
  }
  try {
    window.dispatchEvent(new Event(CHECKOUT_UPDATED_EVENT));
  } catch {
    // تجاهل
  }
}

export function addProductToCheckoutList(
  product: ProductPayInput,
  scope?: string,
): StoredCheckoutItem[] {
  const qtyToAdd = Math.max(1, Number(product.quantity) || 1);
  const cleanPrice = Number(product.price);
  const cleanId = String(product.id || product.name || "").trim();
  const cleanName = String(product.name || "").trim();

  if (
    !cleanId ||
    !cleanName ||
    !Number.isFinite(cleanPrice) ||
    cleanPrice <= 0
  ) {
    return getCheckoutItemsFromStorage(scope);
  }

  const currentList = getCheckoutItemsFromStorage(scope);
  const existingIndex = currentList.findIndex(
    (item) => String(item.id) === cleanId,
  );

  const updatedList: StoredCheckoutItem[] =
    existingIndex >= 0
      ? currentList.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + qtyToAdd }
            : item,
        )
      : [
          ...currentList,
          {
            id: cleanId,
            name: cleanName,
            price: cleanPrice,
            quantity: qtyToAdd,
          },
        ];

  saveCheckoutItemsToStorage(updatedList, scope);
  return updatedList;
}

export function CheckoutScopeSyncer() {
  const { userId, isLoaded } = useAuth();

  useEffect(() => {
    if (!isLoaded) return;
    setActiveCheckoutScope(userId);
  }, [userId, isLoaded]);

  return null;
}

export default function ProductPayButton({
  product,
  className = "",
}: {
  product: ProductPayInput;
  className?: string;
}) {
  const router = useRouter();
  const { userId } = useAuth();
  const scope = userId ? `user_${userId}` : "guest";

  const handleBuyNow = () => {
    const updatedList = addProductToCheckoutList(product, scope);
    const targetItem =
      updatedList.find((i) => String(i.id) === String(product.id)) ??
      updatedList[updatedList.length - 1];

    if (!targetItem) {
      router.push("/checkout");
      return;
    }

    const params = new URLSearchParams({
      id: targetItem.id,
      name: targetItem.name,
      price: String(targetItem.price),
      quantity: String(targetItem.quantity),
    });

    router.push(`/checkout?${params.toString()}`);
  };

  return (
    <button
      type="button"
      onClick={handleBuyNow}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition cursor-pointer ${className}`}
    >
      <CreditCard className="h-4 w-4" />
      <span>Buy Now</span>
    </button>
  );
}
