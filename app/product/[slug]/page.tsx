import React, { Suspense } from "react";
import { notFound } from "next/navigation";
import { client } from "@/sanity/lib/client";
import type { SanityProduct } from "@/sanity/lib/queries";
import ProductDetailsClient from "@/components/product/product-details-client";

const PRODUCT_BY_SLUG_QUERY = `*[_type == "product" && slug.current == $slug][0]{
  _id,
  name,
  "slug": slug.current,
  description,
  price,
  discount,
  stock,
  status,
  categories,
  "images": images[].asset->url
}`;

async function ProductContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const product = await client.fetch<SanityProduct | null>(
    PRODUCT_BY_SLUG_QUERY,
    { slug },
  );

  if (!product) {
    notFound();
  }

  return <ProductDetailsClient product={product} />;
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main className="min-h-screen bg-gray-50/40">
      <Suspense
        fallback={
          <div className="max-w-6xl mx-auto px-4 py-12 text-sm text-gray-500">
            Loading product details...
          </div>
        }
      >
        <ProductContent params={params} />
      </Suspense>
    </main>
  );
}
