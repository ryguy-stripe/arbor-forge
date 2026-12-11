import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type Stripe from "stripe";
import { getAppointmentForCustomer } from "@/lib/appointments";
import { requireCustomer } from "@/lib/auth/dal";
import { SLOTS } from "@/lib/calendar";
import { getDb } from "@/lib/db";
import { cardLabel, formatDate } from "@/lib/format";
import { formatCents } from "@/lib/pricing";
import { getStripe } from "@/lib/stripe/client";
import { retrievePaymentIntent } from "@/lib/stripe/payments";
import { syncAppointmentFromPaymentIntent } from "@/lib/stripe/sync";
import { confirmationState, shouldSyncPayment } from "@/lib/status";

export const metadata: Metadata = { title: "Booking confirmation" };

function Money({ label, cents }: { label: string; cents: number }) {
  return <ListItem label={label} endContent={<Text type="code">{formatCents(cents)}</Text>} />;
}

async function Confirmation({ params }: { params: Promise<{ appointmentId: string }> }) {
  const customer = await requireCustomer();
  const db = getDb();
  let appointment = await getAppointmentForCustomer(db, Number((await params).appointmentId), customer.id);
  if (!appointment) notFound();

  // Webhook-free confirmation: ask Stripe for the PaymentIntent's status and
  // record it. The optional webhook does the same thing; both are idempotent.
  let paymentIntent: Stripe.PaymentIntent | null = null;
  if (appointment.stripePaymentIntentId) {
    paymentIntent = await retrievePaymentIntent(getStripe(), appointment.stripePaymentIntentId);
    if (shouldSyncPayment(appointment)) {
      appointment = (await syncAppointmentFromPaymentIntent(db, paymentIntent, new Date())) ?? appointment;
    }
  }

  const card = paymentIntent && typeof paymentIntent.payment_method === "object" ? paymentIntent.payment_method?.card : null;
  const state = confirmationState(appointment);
  const paid = state === "paid";

  return (
    <VStack gap={6}>
      {state === "paid" ? (
        <Banner status="success" title="You're booked and paid" description="We've received your payment. See you then!" />
      ) : state === "refund_due" ? (
        <Banner
          status="warning"
          title="Payment received for a cancelled appointment"
          description="This appointment was cancelled before your payment went through. We'll refund you, and our team has been notified."
        />
      ) : state === "cancelled" ? (
        <Banner status="error" title="Appointment cancelled" description="This appointment was cancelled. Book another time whenever you're ready." />
      ) : state === "processing" ? (
        <Banner
          status="info"
          title="Payment processing"
          description="Your payment is still being processed. Refresh this page in a moment."
          endContent={<Button href={`/book/${appointment.id}/confirmation`} variant="secondary" size="sm" label="Refresh" />}
        />
      ) : appointment.lastPaymentError ? (
        <Banner
          status="warning"
          title="Payment not completed"
          description={`${appointment.lastPaymentError} Your slot is still reserved.`}
          endContent={<Button href={`/book/${appointment.id}/pay`} variant="secondary" size="sm" label="Pay now" />}
        />
      ) : (
        <Banner
          status="info"
          title="You're booked"
          description="Your slot is reserved. Pay now or any time before your visit from My appointments."
          endContent={<Button href={`/book/${appointment.id}/pay`} variant="secondary" size="sm" label="Pay now" />}
        />
      )}
      <Card padding={6}>
        <VStack gap={4}>
          <Heading level={2}>Receipt</Heading>
          <List density="compact" hasDividers>
            <ListItem label="Service" description={appointment.serviceName} />
            <ListItem label="Date" description={formatDate(appointment.date)} />
            <ListItem label="Time" description={SLOTS[appointment.slot].label} />
            <ListItem label="Address" description={appointment.address} />
            {appointment.technicianName ? <ListItem label="Technician" description={appointment.technicianName} /> : null}
            <Money label="Service price" cents={appointment.basePriceCents} />
            {appointment.premiumCents > 0 ? <Money label="Weekend premium (25%)" cents={appointment.premiumCents} /> : null}
            <Money label={paid ? "Total paid" : "Total due"} cents={appointment.amountCents} />
            {paid && card ? (
              <ListItem label="Card" description={cardLabel({ brand: card.brand, last4: card.last4, expMonth: card.exp_month, expYear: card.exp_year })} />
            ) : null}
          </List>
        </VStack>
      </Card>
      <HStack gap={3}>
        <Button href="/appointments" variant="secondary" label="My appointments" />
        <Button href="/book" variant="ghost" label="Book another" />
      </HStack>
    </VStack>
  );
}

export default function ConfirmationPage({ params }: PageProps<"/book/[appointmentId]/confirmation">) {
  return (
    <Section padding={10}>
      <VStack gap={6} maxWidth={560}>
        <Heading level={1}>Booking confirmation</Heading>
        <Suspense fallback={<Skeleton height={480} />}>
          <Confirmation params={params} />
        </Suspense>
      </VStack>
    </Section>
  );
}
