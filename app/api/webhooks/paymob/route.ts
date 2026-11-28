import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

type JsonRecord = Record<string, unknown>;

const ORDERED_HMAC_KEYS = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order.id",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
] as const;

function getNestedValue(target: JsonRecord, path: string): string {
  const parts = path.split(".");
  let current: unknown = target;

  for (const key of parts) {
    if (typeof current !== "object" || current === null) {
      return "";
    }
    current = (current as JsonRecord)[key];
  }

  return current === undefined || current === null ? "" : String(current);
}

function verifyPaymobHmac(
  obj: JsonRecord,
  secret: string,
  receivedHmac: string,
): boolean {
  if (!receivedHmac) {
    return false;
  }

  const concatenated = ORDERED_HMAC_KEYS.map((key) =>
    getNestedValue(obj, key),
  ).join("");

  const calculatedHmac = crypto
    .createHmac("sha512", secret)
    .update(concatenated)
    .digest("hex");

  const calcBuf = Buffer.from(calculatedHmac.toLowerCase(), "utf8");
  const recvBuf = Buffer.from(receivedHmac.toLowerCase(), "utf8");

  if (calcBuf.length !== recvBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(calcBuf, recvBuf);
}

export async function POST(req: NextRequest) {
  try {
    const hmacSecret = process.env.PAYMOB_HMAC_SECRET;
    const receivedHmac = req.nextUrl.searchParams.get("hmac") || "";
    const body = (await req.json()) as JsonRecord;
    const rawObj = body?.obj;

    if (typeof rawObj !== "object" || rawObj === null) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const transaction = rawObj as JsonRecord;

    if (hmacSecret) {
      const isValid = verifyPaymobHmac(transaction, hmacSecret, receivedHmac);
      if (!isValid) {
        return NextResponse.json(
          { error: "Invalid HMAC signature" },
          { status: 401 },
        );
      }
    }

    const isSuccess =
      Boolean(transaction.success) && !Boolean(transaction.error_occured);

    const orderObj =
      typeof transaction.order === "object" && transaction.order !== null
        ? (transaction.order as JsonRecord)
        : null;

    if (isSuccess) {
      console.log("Paymob payment succeeded:", {
        transactionId: transaction.id,
        orderId: orderObj?.id,
        amountCents: transaction.amount_cents,
        currency: transaction.currency,
      });
    } else {
      console.warn("Paymob payment failed or pending:", transaction.id);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Paymob webhook error:", error);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}