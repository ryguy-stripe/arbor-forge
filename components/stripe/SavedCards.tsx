"use client";

import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { List, ListItem } from "@astryxdesign/core/List";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { removeCard } from "@/app/(site)/account/cards/actions";
import { AddCardForm } from "@/components/stripe/AddCardForm";
import { cardLabel } from "@/lib/format";
import type { SavedCard } from "@/lib/stripe/payments";

export function SavedCards({ cards }: { cards: SavedCard[] }) {
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<SavedCard | null>(null);
  const [working, setWorking] = useState(false);
  const showToast = useToast();

  async function confirmRemove() {
    if (!removing) return;
    setWorking(true);
    const result = await removeCard(removing.id);
    setWorking(false);
    setRemoving(null);
    showToast({ body: result.ok ? "Card removed" : "We couldn't remove that card.", type: result.ok ? "info" : "error" });
  }

  return (
    <VStack gap={6}>
      {cards.length === 0 ? (
        <EmptyState title="No saved cards" description="Save a card here or when you pay, and you can check out faster next time." />
      ) : (
        <List hasDividers>
          {cards.map((card) => (
            <ListItem
              key={card.id}
              label={cardLabel(card)}
              endContent={<Button variant="secondary" size="sm" label="Remove" onClick={() => setRemoving(card)} />}
            />
          ))}
        </List>
      )}
      {adding ? (
        <Card padding={6} maxWidth={480}>
          <AddCardForm onDone={() => setAdding(false)} />
        </Card>
      ) : (
        <Button variant="primary" label="Add a card" onClick={() => setAdding(true)} />
      )}
      <AlertDialog
        isOpen={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Remove this card?"
        description={removing ? `${cardLabel(removing)} will be removed from your account.` : ""}
        actionLabel="Remove card"
        onAction={confirmRemove}
        isActionLoading={working}
      />
    </VStack>
  );
}
