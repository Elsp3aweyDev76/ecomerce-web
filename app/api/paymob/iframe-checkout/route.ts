import { NextRequest, NextResponse } from "next/server";
import { client } from "@/sanity/lib/client";

export interface CheckoutProductPayload {
  id: string;
  name?: string;
  price?: number;
  quantity: number;
}

export interface CustomerBillingPayload {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  city?: string;
  street?: string;
}

interface SanityCatalogProduct {
  _id: string;
  name: string;
  slug?: string;
  price: number;
  discount?: number;
  stock?: number;
}

const CATALOG_PRODUCTS_QUERY = `*[_type == "product" && (_id in $ids || slug.current in $ids)]{
  _id,
  name,
  "slug": slug.current,
  price,
  discount,
  stock
}`;

function computeFinalUnitPrice(product: SanityCatalogProduct): number {
  const basePrice = Number(product.price);
  const discount = Number(product.discount ?? 0);

  if (!Number.isFinite(basePrice) || basePrice <= 0) {
    return 0;
  }

  if (discount > 0) {
    // يدعم الخصم كنسبة مئوية أو قيمة مباشرة حسب إدخال المنتج
    const afterPercent = basePrice * (1 - discount / 100);
    return Number.isFinite(afterPercent) && afterPercent > 0
      ? Number(afterPercent.toFixed(2))
      : basePrice;
  }

  return Number(basePrice.toFixed(2));
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.PAYMOB_API_KEY?.trim();
    const rawIntegrationId = process.env.PAYMOB_CARD_INTEGRATION_ID?.trim();
    const integrationId = Number(rawIntegrationId);
    const iframeId = process.env.PAYMOB_IFRAME_ID?.trim();

    if (
      !apiKey ||
      !rawIntegrationId ||
      !Number.isInteger(integrationId) ||
      integrationId <= 0 ||
      !iframeId
    ) {
      return NextResponse.json(
        {
          error:
            "Paymob environment variables are missing or invalid (PAYMOB_API_KEY, PAYMOB_CARD_INTEGRATION_ID, PAYMOB_IFRAME_ID)",
        },
        { status: 500 },
      );
    }

    const body = await req.json();
    const items = (body?.items ?? []) as CheckoutProductPayload[];
    const customer = (body?.customer ?? {}) as CustomerBillingPayload;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "No product selected for checkout" },
        { status: 400 },
      );
    }

    const requestedIds = Array.from(
      new Set(
        items
          .map((item) => String(item.id ?? "").trim())
          .filter((id) => id.length > 0),
      ),
    );

    if (requestedIds.length === 0) {
      return NextResponse.json(
        { error: "Missing product identifiers" },
        { status: 400 },
      );
    }

    const catalogProducts = await client.fetch<SanityCatalogProduct[]>(
      CATALOG_PRODUCTS_QUERY,
      { ids: requestedIds },
    );

    const productMap = new Map<string, SanityCatalogProduct>();
    for (const p of catalogProducts ?? []) {
      productMap.set(String(p._id), p);
      if (p.slug) {
        productMap.set(String(p.slug), p);
      }
    }

    const normalizedItems = items.map((item) => {
      const itemKey = String(item.id ?? "").trim();
      const matchedProduct = productMap.get(itemKey);

      if (!matchedProduct) {
        throw new Error(`Product not found in catalog: ${itemKey || "unknown"}`);
      }

      if (
        typeof matchedProduct.stock === "number" &&
        matchedProduct.stock <= 0
      ) {
        throw new Error(`Product out of stock: ${matchedProduct.name}`);
      }

      const authoritativePrice = computeFinalUnitPrice(matchedProduct);
      const unitCents = Math.round(authoritativePrice * 100);
      const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));

      if (!Number.isFinite(unitCents) || unitCents <= 0) {
        throw new Error(`Invalid catalog price for product: ${matchedProduct.name}`);
      }

      return {
        id: String(matchedProduct._id),
        name: String(matchedProduct.name).trim(),
        quantity: qty,
        unitCents,
      };
    });

    const amountCents = normalizedItems.reduce(
      (sum, item) => sum + item.unitCents * item.quantity,
      0,
    );

    const authRes = await fetch("https://accept.paymob.com/api/auth/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey }),
    });
    const authData = await authRes.json();

    if (!authRes.ok || !authData?.token) {
      return NextResponse.json(
        {
          error:
            authData?.detail ||
            authData?.message ||
            "Failed to authenticate with Paymob",
        },
        { status: 500 },
      );
    }

    const authToken: string = authData.token;

    const orderRes = await fetch(
      "https://accept.paymob.com/api/ecommerce/orders",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auth_token: authToken,
          delivery_needed: "false",
          amount_cents: amountCents,
          currency: "EGP",
          items: normalizedItems.map((item) => ({
            name: item.name,
            amount_cents: item.unitCents,
            description: item.name,
            quantity: item.quantity,
          })),
        }),
      },
    );
    const orderData = await orderRes.json();

    if (!orderRes.ok || !orderData?.id) {
      return NextResponse.json(
        {
          error:
            orderData?.detail ||
            orderData?.message ||
            "Failed to register order in Paymob",
        },
        { status: 500 },
      );
    }

    const keyRes = await fetch(
      "https://accept.paymob.com/api/acceptance/payment_keys",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auth_token: authToken,
          amount_cents: amountCents,
          expiration: 3600,
          order_id: orderData.id,
          currency: "EGP",
          integration_id: integrationId,
          billing_data: {
            first_name: customer.firstName?.trim() || "Customer",
            last_name: customer.lastName?.trim() || "Order",
            email: customer.email?.trim() || "no-reply@checkout.local",
            phone_number: customer.phone?.trim() || "01000000000",
            apartment: "NA",
            floor: "NA",
            street: customer.street?.trim() || "NA",
            building: "NA",
            shipping_method: "PKG",
            postal_code: "00000",
            city: customer.city?.trim() || "NA",
            country: "EG",
            state: "NA",
          },
        }),
      },
    );
    const keyData = await keyRes.json();

    if (!keyRes.ok || !keyData?.token) {
      return NextResponse.json(
        {
          error:
            keyData?.detail ||
            keyData?.message ||
            "Failed to generate payment key",
        },
        { status: 500 },
      );
    }

    const iframeUrl = `https://accept.paymob.com/api/acceptance/iframes/${iframeId}?payment_token=${keyData.token}`;

    return NextResponse.json({
      iframeUrl,
      orderId: orderData.id,
    });
  } catch (error) {
    console.error("Paymob iframe checkout error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unexpected checkout error",
      },
      { status: 500 },
    );
  }
}