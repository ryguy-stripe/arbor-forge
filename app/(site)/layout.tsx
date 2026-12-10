import { AppFrame } from "@/components/AppFrame";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <AppFrame>{children}</AppFrame>;
}
