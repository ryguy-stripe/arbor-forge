import { VStack } from "@astryxdesign/core/VStack";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { CredentialsBar } from "@/components/marketing/CredentialsBar";
import { Hero } from "@/components/marketing/Hero";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { ServicesPreview } from "@/components/marketing/ServicesPreview";
import { StatsStrip } from "@/components/marketing/StatsStrip";
import { Testimonials } from "@/components/marketing/Testimonials";
import { WhoWeAre } from "@/components/marketing/WhoWeAre";

// The landing page. Its facts and copy live in lib/marketing-content.ts (fictional workshop content).
export default function Home() {
  return (
    <VStack gap={0}>
      <Hero />
      <WhoWeAre />
      <StatsStrip />
      <CredentialsBar />
      <ServicesPreview />
      <HowItWorks />
      <Testimonials />
      <ClosingCta />
    </VStack>
  );
}
