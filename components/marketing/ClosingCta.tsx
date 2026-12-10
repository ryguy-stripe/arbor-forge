import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { VStack } from "@astryxdesign/core/VStack";
import { PhotoBand } from "@/components/marketing/PhotoBand";
import { PHOTOS } from "@/lib/marketing-content";

/** Last call to action over the planting photo. */
export function ClosingCta() {
  return (
    <PhotoBand photo={PHOTOS.planting} minHeight={360}>
      <VStack gap={4} hAlign="center" padding={8}>
        <Heading level={2} justify="center">
          Ready when your trees are.
        </Heading>
        <Button href="/book" variant="primary" size="lg" label="Book today" />
      </VStack>
    </PhotoBand>
  );
}
