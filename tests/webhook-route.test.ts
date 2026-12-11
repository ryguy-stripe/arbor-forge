import Stripe from "stripe";
import { beforeAll, expect, test } from "vitest";
import { createBooking, getAppointment, setPaymentIntentId } from "@/lib/appointments";
import { createUser } from "@/lib/auth/users";
import { addDays, todayLocal } from "@/lib/calendar";
import { getDb } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";

const SECRET = "whsec_test_secret";
let appointmentId: number;

beforeAll(async () => {
  process.env.DATABASE_PATH = ":memory:";
  process.env.STRIPE_SECRET_KEY = "sk_test_x";
  process.env.STRIPE_WEBHOOK_SECRET = SECRET;
  const db = getDb();
  await seedDatabase(db, { adminEmail: "admin@example.com", adminPassword: "pw" });
  const user = await createUser(db, { email: "test@example.com", name: "T", passwordHash: "x", role: "customer", stripeCustomerId: "cus_1" });
  const r = await createBooking(db, { customerId: user.id, serviceId: 1, date: addDays(todayLocal(new Date()), 3), slot: "10-12", address: "x", notes: "" }, new Date());
  if (!r.ok) throw new Error(r.reason);
  appointmentId = r.appointment.id;
  await setPaymentIntentId(db, appointmentId, "pi_route");
});

function signedRequest(payload: string, signature?: string) {
  const header = signature ?? new Stripe("sk_test_x").webhooks.generateTestHeaderString({ payload, secret: SECRET });
  return new Request("http://localhost/api/webhooks/stripe", { method: "POST", body: payload, headers: { "stripe-signature": header } });
}

test("a bad signature is rejected with 400", async () => {
  const { POST } = await import("@/app/api/webhooks/stripe/route");
  expect((await POST(signedRequest("{}", "t=1,v1=bad"))).status).toBe(400);
});

test("a signed payment_intent.succeeded event confirms the appointment", async () => {
  const { POST } = await import("@/app/api/webhooks/stripe/route");
  const payload = JSON.stringify({
    id: "evt_1",
    object: "event",
    type: "payment_intent.succeeded",
    data: { object: { object: "payment_intent", id: "pi_route", status: "succeeded", metadata: { appointment_id: String(appointmentId) }, last_payment_error: null } },
  });
  const response = await POST(signedRequest(payload));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ received: true });
  expect((await getAppointment(getDb(), appointmentId))!.status).toBe("confirmed");
});
