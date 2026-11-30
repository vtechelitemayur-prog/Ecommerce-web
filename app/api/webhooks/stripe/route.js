import { NextResponse } from "next/server";
import stripe from "@/lib/stripe";
import { handleStripeWebhookEvent } from "@/services/orders/stripe.service";

/**
 * Stripe Webhook Route Handler (Next.js App Router)
 * Listens for verified Stripe asynchronous events.
 * Uses the raw request text body to verify signature before any processing.
 */
export async function POST(request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("[Stripe Webhook Error]: STRIPE_WEBHOOK_SECRET is not configured");
    return NextResponse.json(
      { error: "Webhook secret is not configured" },
      { status: 500 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 }
    );
  }

  let event;

  try {
    // Read raw body as text for cryptographic signature check
    const rawBody = await request.text();
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    console.error("[Stripe Webhook Signature Verification Failed]:", err.message);
    return NextResponse.json(
      { error: `Webhook signature verification failed: ${err.message}` },
      { status: 400 }
    );
  }

  try {
    await handleStripeWebhookEvent(event);
    return NextResponse.json({ received: true }, { status: 200 });
  } catch (err) {
    console.error(`[Stripe Webhook Handler Error] [${event.type}]:`, err.message);
    return NextResponse.json(
      { error: "Webhook event handling failed", details: err.message },
      { status: 500 }
    );
  }
}
