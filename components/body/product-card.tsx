"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Flame, Heart, ShoppingBag, Star } from "lucide-react";
import { SanityProduct } from "@/sanity/lib/queries";
import { addProductToCheckoutList } from "@/components/checkout/product-pay-button";

interface ProductCardProps {
  product: SanityProduct;
  viewMode?: "grid" | "list";
}

export default function ProductCard({
  product,
  viewMode = "grid",
}: ProductCardProps) {
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [addedToCheckout, setAddedToCheckout] = useState(false);

  const hasExplicitStock = typeof product.stock === "number";
  const stockCount = hasExplicitStock ? (product.stock ?? 0) : null;
  const isOutOfStock =
    hasExplicitStock && stockCount !== null && stockCount <= 0;
  const discount = product.discount ?? 0;

  const originalPrice =
    discount > 0 ? product.price / (1 - discount / 100) : null;

  const formatPrice = (amount: number) =>
    new Intl.NumberFormat("en-EG", {
      style: "currency",
      currency: "EGP",
      minimumFractionDigits: 2,
    }).format(amount);

  const handleAddToCheckout = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (isOutOfStock) return;

    addProductToCheckoutList({
      id: String(product._id || product.slug || product.name),
      name: product.name,
      price: Number(product.price),
      quantity: 1,
    });

    setAddedToCheckout(true);
  };

  return (
    <div
      className={`group rounded-xl border border-blue-100/80 bg-white overflow-hidden transition-all duration-300 hover:shadow-md hover:border-emerald-600/30 ${
        viewMode === "list"
          ? "flex flex-col sm:flex-row items-stretch"
          : "flex flex-col"
      }`}
    >
      <div
        className={`relative bg-shop_light_bg overflow-hidden flex items-center justify-center ${
          viewMode === "list" ? "w-full sm:w-60 h-60 shrink-0" : "w-full h-64"
        }`}
      >
        {product.status === "hot" && (
          <span
            title="Hot Deal"
            className="absolute top-3 left-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-orange-400 bg-white text-orange-500 shadow-2xs"
          >
            <Flame className="h-4 w-4 fill-orange-500" />
          </span>
        )}
        {product.status === "sale" && (
          <span className="absolute top-3 left-3 z-10 rounded-full border border-emerald-600 bg-white px-2.5 py-0.5 text-[11px] font-semibold uppercase text-emerald-700">
            Sale
          </span>
        )}
        {product.status === "new" && (
          <span className="absolute top-3 left-3 z-10 rounded-full border border-blue-500 bg-white px-2.5 py-0.5 text-[11px] font-semibold uppercase text-blue-600">
            New
          </span>
        )}

        <button
          type="button"
          onClick={() => setIsWishlisted((prev) => !prev)}
          aria-label="Add to wishlist"
          className="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-gray-700 shadow-2xs transition hover:bg-emerald-800 hover:text-white cursor-pointer"
        >
          <Heart
            className={`h-4 w-4 ${
              isWishlisted ? "fill-red-500 text-red-500" : ""
            }`}
          />
        </button>

        <Link
          href={`/product/${product.slug}`}
          className="relative w-full h-full flex items-center justify-center p-5"
        >
          {product.images?.[0] ? (
            <Image
              src={product.images[0]}
              alt={product.name}
              fill
              sizes="(max-width: 768px) 100vw, 25vw"
              className="object-contain p-4 transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <span className="text-xs text-gray-400">No Image</span>
          )}
        </Link>
      </div>

      <div className="p-4 flex flex-col justify-between flex-1 space-y-2.5">
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400 line-clamp-1">
            {product.categories?.length
              ? product.categories.join(", ")
              : "GADGET ACCESSORIES, ELECTRONICS"}
          </p>

          <Link href={`/product/${product.slug}`}>
            <h3 className="text-[15px] font-bold text-gray-900 line-clamp-1 hover:text-emerald-800 transition">
              {product.name}
            </h3>
          </Link>

          <div className="flex items-center gap-1.5 pt-0.5">
            <div className="flex items-center gap-0.5">
              {[...Array(5)].map((_, idx) => (
                <Star
                  key={idx}
                  className="h-3.5 w-3.5 fill-emerald-500 text-emerald-500"
                />
              ))}
            </div>
            <span className="text-xs text-gray-400 font-medium">1 Review</span>
          </div>

          <div className="flex items-center gap-2 text-xs pt-0.5">
            <span className="text-gray-700 font-medium">
              {isOutOfStock ? "Out of Stock" : "In Stock"}
            </span>
            {!isOutOfStock && stockCount !== null && (
              <span className="font-bold text-emerald-800">{stockCount}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-base font-extrabold text-emerald-900">
              {formatPrice(product.price)}
            </span>

            {originalPrice && (
              <span className="text-xs font-medium text-gray-400 line-through">
                {formatPrice(originalPrice)}
              </span>
            )}

            {discount > 0 && (
              <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-500">
                -{discount}%
              </span>
            )}
          </div>
        </div>

        <div className="pt-1">
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAddToCheckout}
            className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
              addedToCheckout
                ? "bg-emerald-800 hover:bg-emerald-900"
                : "bg-[#385a4c] hover:bg-[#2b463b]"
            }`}
          >
            {isOutOfStock ? (
              <>
                <ShoppingBag className="h-4 w-4" />
                <span>Out of Stock</span>
              </>
            ) : addedToCheckout ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                <span>تمت إضافته إلى المدفوعات</span>
              </>
            ) : (
              <>
                <ShoppingBag className="h-4 w-4 shrink-0" />
                <span>Add to Cart</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
