import type { Metadata } from "next";
import { AdminFrame } from "@/components/AdminFrame";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Arbor Forge Admin" } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminFrame>{children}</AdminFrame>;
}
