import { getDb } from "@/lib/db";
import { getStripe } from "@/lib/stripe/client";
import { constructWebhookEvent } from "@/lib/stripe/payments";
import { handleStripeEvent } from "@/lib/stripe/sync";

// Optional. The app works without webhooks: the confirmation page asks Stripe
// for the PaymentIntent's status. If you do create an endpoint, pin it to
// API version 2024-06-20 so event payloads match the rest of the app
// (see docs/stripe-integration.md).
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "Webhooks not configured" }, { status: 404 });

  const signature = request.headers.get("stripe-signature");
  // Signature verification needs the exact raw body, so read it as text.
  const rawBody = await request.text();
  let event;
  try {
    event = constructWebhookEvent(getStripe(), rawBody, signature ?? "", secret);
  } catch {
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  await handleStripeEvent(getDb(), event, new Date());
  return Response.json({ received: true });
}
