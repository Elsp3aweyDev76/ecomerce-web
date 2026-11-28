import { NextRequest, NextResponse } from "next/server";

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

interface CustomerInfo {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
}

export async function POST(req: NextRequest) {
  try {
    const secretKey = process.env.PAYMOB_SECRET_KEY;
    const cardIntegrationId = Number(process.env.PAYMOB_CARD_INTEGRATION_ID);

    if (!secretKey || !cardIntegrationId) {
      return NextResponse.json(
        { error: "Paymob environment variables are missing" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const items = (body?.items ?? []) as CartItem[];
    const customer = (body?.customer ?? {}) as CustomerInfo;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
    }

    const totalAmountCents = items.reduce((sum, item) => {
      const unitCents = Math.round(Number(item.price) * 100);
      const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
      if (!Number.isFinite(unitCents) || unitCents <= 0) {
        throw new Error(`Invalid price for item: ${item.name}`);
      }
      return sum + unitCents * qty;
    }, 0);

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;

    const payload = {
      amount: totalAmountCents,
      currency: "EGP",
      payment_methods: [cardIntegrationId],
      items: items.map((item) => ({
        name: item.name,
        amount: Math.round(Number(item.price) * 100),
        description: item.name,
        quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
      })),
      billing_data: {
        first_name: customer.firstName || "Customer",
        last_name: customer.lastName || "User",
        email: customer.email || "customer@example.com",
        phone_number: customer.phone || "+201000000000",
        country: "EG",
        city: "Zagazig",
        street: "Main Street",
        building: "1",
        floor: "1",
        apartment: "1",
      },
      redirection_url: `${appUrl}/pages/shop?payment=status`,
    };

    const response = await fetch("https://accept.paymob.com/v1/intention/", {
      method: "POST",
      headers: {
        Authorization: `Token ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok || !data?.client_secret) {
      console.error("Paymob intention failed:", data);
      return NextResponse.json(
        { error: "Failed to initialize Paymob checkout" },
        { status: 500 }
      );
    }

    const publicKey = process.env.PAYMOB_PUBLIC_KEY;
    const checkoutUrl = `https://accept.paymob.com/unifiedcheckout/?publicKey=${publicKey}&clientSecret=${data.client_secret}`;

    return NextResponse.json({
      checkoutUrl,
      intentionId: data.id,
    });
  } catch (error) {
    console.error("Paymob checkout error:", error);
    return NextResponse.json(
      { error: "Unexpected error during checkout" },
      { status: 500 }
    );
  }
}