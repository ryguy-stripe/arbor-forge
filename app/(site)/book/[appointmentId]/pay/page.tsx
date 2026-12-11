import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PriceSummary } from "@/components/PriceSummary";
import { PayForm } from "@/components/stripe/PayForm";
import { getAppointmentForCustomer } from "@/lib/appointments";
import { requireCustomer } from "@/lib/auth/dal";
import { SLOTS } from "@/lib/calendar";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { formatCents } from "@/lib/pricing";
import { getStripe } from "@/lib/stripe/client";
import { getOrCreatePaymentIntent, listSavedCards } from "@/lib/stripe/payments";
import { syncAppointmentFromPaymentIntent } from "@/lib/stripe/sync";

export const metadata: Metadata = { title: "Payment" };

async function Payment({ params }: { params: Promise<{ appointmentId: string }> }) {
  const customer = await requireCustomer();
  const db = getDb();
  const appointment = await getAppointmentForCustomer(db, Number((await params).appointmentId), customer.id);
  if (!appointment) notFound();
  if (appointment.status !== "booked") redirect(`/book/${appointment.id}/confirmation`);

  const stripe = getStripe();
  // Create the PaymentIntent now (or reuse it on reload); its secret is only
  // handed to the browser by prepareConfirmation, right before confirming.
  const paymentIntent = await getOrCreatePaymentIntent(stripe, db, appointment);
  // Already paid (e.g. the tab closed before the confirmation page loaded):
  // record it and show the confirmation instead of asking to pay again.
  if (paymentIntent.status === "succeeded" || paymentIntent.status === "processing") {
    await syncAppointmentFromPaymentIntent(db, paymentIntent, new Date());
    redirect(`/book/${appointment.id}/confirmation`);
  }
  const savedCards = customer.stripeCustomerId ? await listSavedCards(stripe, customer.stripeCustomerId) : [];

  return (
    <VStack gap={6}>
      <Card padding={6}>
        <VStack gap={4}>
          <Heading level={2}>{appointment.serviceName}</Heading>
          <List density="compact">
            <ListItem label="Date" description={formatDate(appointment.date)} />
            <ListItem label="Time" description={SLOTS[appointment.slot].label} />
            <ListItem label="Address" description={appointment.address} />
            {appointment.technicianName ? (
              <ListItem label="Technician" description={appointment.technicianName.split(" ")[0]} />
            ) : null}
          </List>
          <PriceSummary
            serviceName={appointment.serviceName}
            price={{ baseCents: appointment.basePriceCents, premiumCents: appointment.premiumCents, totalCents: appointment.amountCents }}
          />
        </VStack>
      </Card>
      <PayForm
        appointmentId={appointment.id}
        amountLabel={formatCents(appointment.amountCents)}
        email={customer.email}
        savedCards={savedCards}
      />
    </VStack>
  );
}

export default function PayPage({ params }: PageProps<"/book/[appointmentId]/pay">) {
  return (
    <Section padding={10}>
      <VStack gap={6} maxWidth={560}>
        <Heading level={1}>Payment</Heading>
        <Suspense fallback={<Skeleton height={480} />}>
          <Payment params={params} />
        </Suspense>
      </VStack>
    </Section>
  );
}
