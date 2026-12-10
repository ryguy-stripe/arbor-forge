"use client";

import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";
import { CardElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { startAddCard } from "@/app/(site)/account/cards/actions";
import { CardField } from "@/components/stripe/CardField";
import { StripeElementsProvider } from "@/components/stripe/StripeElementsProvider";

function AddCardFormInner({ onDone }: { onDone: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [cardError, setCardError] = useState<string>();
  const [error, setError] = useState<string>();
  const [working, setWorking] = useState(false);

  async function save() {
    if (!stripe || !elements || working) return;
    setWorking(true);
    setError(undefined);
    try {
      // SetupIntent: saves the card to the Customer without charging it.
      const started = await startAddCard();
      if (!started.ok) {
        setError(started.error);
        return;
      }
      const result = await stripe.confirmCardSetup(started.clientSecret, {
        payment_method: { card: elements.getElement(CardElement)! },
      });
      if (result.error) {
        setError(result.error.message ?? "We couldn't save that card.");
        return;
      }
      onDone();
      router.refresh();
    } finally {
      setWorking(false);
    }
  }

  return (
    <VStack gap={4}>
      <CardField onChange={(e) => setCardError(e.error?.message)} error={cardError} />
      {error ? <Banner status="error" title="Card not saved" description={error} /> : null}
      <HStack gap={3}>
        <Button variant="primary" label="Save card" onClick={save} isLoading={working} isDisabled={!stripe} />
        <Button variant="ghost" label="Cancel" onClick={onDone} />
      </HStack>
    </VStack>
  );
}

export function AddCardForm({ onDone }: { onDone: () => void }) {
  return (
    <StripeElementsProvider>
      <AddCardFormInner onDone={onDone} />
    </StripeElementsProvider>
  );
}
