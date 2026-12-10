import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import Image from "next/image";
import type { CSSProperties } from "react";
import { PHOTOS, WHO_WE_ARE } from "@/lib/marketing-content";

const cover: CSSProperties = { objectFit: "cover" };

/** Company story beside the climber photo (the Astryx side-gallery pattern). */
export function WhoWeAre() {
  return (
    <Section padding={10}>
      <HStack wrap="wrap" gap={10} vAlign="center" hAlign="center">
        <VStack gap={4} maxWidth={560}>
          <Heading level={2}>{WHO_WE_ARE.heading}</Heading>
          {WHO_WE_ARE.paragraphs.map((p) => (
            <Text key={p} type="large" color="secondary">
              {p}
            </Text>
          ))}
          <VStack gap={2}>
            {WHO_WE_ARE.points.map((p) => (
              <Text key={p} weight="bold" color="accent">
                ✓ {p}
              </Text>
            ))}
          </VStack>
        </VStack>
        <VStack width="100%" maxWidth={420}>
          <AspectRatio ratio={3 / 4}>
            <Image
              src={PHOTOS.climber.src}
              alt={PHOTOS.climber.alt}
              fill
              sizes="(min-width: 900px) 420px, 100vw"
              style={cover}
            />
          </AspectRatio>
        </VStack>
      </HStack>
    </Section>
  );
}
