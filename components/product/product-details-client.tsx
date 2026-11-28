"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Minus, Plus, ShieldCheck } from "lucide-react";
import ProductPayButton from "@/components/checkout/product-pay-button";
import type { SanityProduct } from "@/sanity/lib/queries";

export default function ProductDetailsClient({
  product,
}: {
  product: SanityProduct;
}) {
  const [quantity, setQuantity] = useState<number>(1);

  const finalPrice =
    product.discount && product.discount > 0
      ? Math.max(1, product.price - product.discount)
      : product.price;

  const mainImage = product.images?.[0];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <Link
        href="/pages/shop"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Shop
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 rounded-2xl border border-gray-200 bg-white p-6">
        {/* Product Image */}
        <div className="rounded-xl bg-gray-100 overflow-hidden aspect-square flex items-center justify-center">
          {mainImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={mainImage}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-sm text-gray-400">No image available</span>
          )}
        </div>

        {/* Product Info & Buy Now */}
        <div className="flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            {product.status && (
              <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold uppercase bg-emerald-50 text-emerald-700">
                {product.status}
              </span>
            )}

            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-bold text-gray-900">
                {finalPrice.toFixed(2)} EGP
              </span>
              {product.discount && product.discount > 0 ? (
                <span className="text-sm line-through text-gray-400">
                  {product.price.toFixed(2)} EGP
                </span>
              ) : null}
            </div>

            {product.description && (
              <p className="text-sm leading-relaxed text-gray-600">
                {product.description}
              </p>
            )}
          </div>

          <div className="space-y-4 pt-4 border-t border-gray-100">
            {/* Quantity Selector */}
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-gray-700">
                Quantity:
              </span>
              <div className="inline-flex items-center rounded-xl border border-gray-200">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2 text-gray-600 hover:bg-gray-100 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="px-4 text-sm font-semibold">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="p-2 text-gray-600 hover:bg-gray-100 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Direct Card Checkout Button */}
            <ProductPayButton
              product={{
                id: product._id,
                name: product.name,
                price: finalPrice,
                quantity,
              }}
              className="w-full py-3"
            />

            <p className="inline-flex items-center gap-1.5 text-xs text-gray-500">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Instant card checkout available for guests and registered users.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
