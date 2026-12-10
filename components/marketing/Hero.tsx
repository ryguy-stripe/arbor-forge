import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { PhotoBand } from "@/components/marketing/PhotoBand";
import { FOUNDED_YEAR, PHOTOS } from "@/lib/marketing-content";

/** Full-width photo hero: the maples behind a dark scrim, copy and the two calls to action on top. */
export function Hero() {
  return (
    <PhotoBand photo={PHOTOS.hero} minHeight="min(70dvh, 720px)" priority>
      <VStack gap={5} hAlign="start" maxWidth={680} padding={10}>
        <Heading level={1} type="display-2">
          Pacific Northwest tree care since {FOUNDED_YEAR}
        </Heading>
        <Text type="large">Certified arborists · Licensed &amp; insured · Free estimates</Text>
        <HStack gap={3} wrap="wrap">
          <Button href="/book" variant="primary" size="lg" label="Book today" />
          <Button href="/services" variant="secondary" size="lg" label="Our services" />
        </HStack>
      </VStack>
    </PhotoBand>
  );
}
