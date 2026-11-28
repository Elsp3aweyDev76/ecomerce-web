"use client";

import React, { useState } from "react";
import { ShoppingCart, CheckCircle2 } from "lucide-react";
import {
  addProductToCheckoutList,
  type ProductPayInput,
} from "./product-pay-button";

export default function AddToCheckoutButton({
  product,
  className = "",
}: {
  product: ProductPayInput;
  className?: string;
}) {
  const [addedToCheckout, setAddedToCheckout] = useState(false);

  const handleAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (!product?.name || !Number.isFinite(Number(product?.price))) {
      console.error("Invalid product passed to AddToCheckoutButton:", product);
      return;
    }

    addProductToCheckoutList({
      ...product,
      id: String(product.id || product.name),
      price: Number(product.price),
      quantity: Math.max(1, Number(product.quantity) || 1),
    });

    setAddedToCheckout(true);
  };

  return (
    <button
      type="button"
      onClick={handleAdd}
      className={`relative z-10 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
        addedToCheckout
          ? "bg-emerald-800 text-emerald-50 ring-1 ring-emerald-400/50"
          : "bg-[#1f4d3a] text-white hover:bg-[#173b2c]"
      } ${className}`}
    >
      {addedToCheckout ? (
        <>
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
          <span>تمت إضافته إلى المدفوعات</span>
        </>
      ) : (
        <>
          <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
          <span>Add to Cart</span>
        </>
      )}
    </button>
  );
}
