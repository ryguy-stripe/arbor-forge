import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Metadata } from "next";
import { AppFrame } from "@/components/AppFrame";
import { MapleScene } from "@/components/pixel/MapleScene";
import { SandBand } from "@/components/SandBand";

export const metadata: Metadata = { title: "Page not found" };

/** The 404 page: the tan pixel-art maple, with its falling leaf. */
export default function NotFound() {
  return (
    <SandBand>
      <AppFrame footer={false} height="fill">
        <Section padding={10} minHeight="100%">
          <HStack gap={10} vAlign="center" hAlign="between" wrap="wrap">
            <VStack gap={5} hAlign="start" maxWidth={560}>
              <Heading level={1} type="display-2">
                This page fell out of the tree.
              </Heading>
              <Text type="large" color="secondary">
                We couldn&apos;t find what you were looking for. It may have moved, or the link may be wrong.
              </Text>
              <HStack gap={3} wrap="wrap">
                <Button href="/" variant="primary" size="lg" label="Back to home" />
                <Button href="/book" variant="secondary" size="lg" label="Book today" />
              </HStack>
            </VStack>
            <VStack width="100%" maxWidth={560}>
              <MapleScene />
            </VStack>
          </HStack>
        </Section>
      </AppFrame>
    </SandBand>
  );
}
