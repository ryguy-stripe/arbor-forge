"use client";

import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { logOut } from "@/app/(site)/logout/actions";
import { BrandLockup } from "@/components/BrandLogo";

export type NavUser = { role: "customer" | "admin" } | null;

const PUBLIC_LINKS = [{ href: "/services", label: "Services" }];

const CUSTOMER_LINKS = [
  { href: "/book", label: "Book" },
  { href: "/appointments", label: "My appointments" },
  { href: "/account/cards", label: "Saved cards" },
];

// The lockup image carries the name (alt="Arbor Forge"), so there is no heading text.
const wordmark = <TopNavHeading logo={<BrandLockup />} headingHref="/" />;

/** Placeholder nav while the signed-in user loads. Reads no URL data, so it can prerender. */
export function SiteNavFallback() {
  return <TopNav heading={wordmark} />;
}

type NavLink = { href: string; label: string };

function NavItems({ links, pathname }: { links: NavLink[]; pathname: string | null }) {
  return links.map((l) => (
    <TopNavItem key={l.href} href={l.href} label={l.label} isSelected={pathname?.startsWith(l.href) ?? false} />
  ));
}

// usePathname() is URL data; reading it in its own Suspense boundary keeps
// dynamic routes like /book/[appointmentId]/pay prerenderable.
function SelectedNavItems({ links }: { links: NavLink[] }) {
  return <NavItems links={links} pathname={usePathname()} />;
}

/** Top navigation for the customer-facing site. */
export function SiteNav({ user }: { user: NavUser }) {
  const roleLinks = user?.role === "customer" ? CUSTOMER_LINKS : user?.role === "admin" ? [{ href: "/admin", label: "Admin" }] : [];
  const links = [...PUBLIC_LINKS, ...roleLinks];
  return (
    <TopNav
      heading={wordmark}
      startContent={
        <Suspense fallback={<NavItems links={links} pathname={null} />}>
          <SelectedNavItems links={links} />
        </Suspense>
      }
      endContent={
        user ? (
          <form action={logOut}>
            <Button type="submit" variant="ghost" size="sm" label="Log out" />
          </form>
        ) : (
          <HStack gap={2}>
            <Button href="/login" variant="ghost" size="sm" label="Log in" />
            <Button href="/signup" variant="primary" size="sm" label="Sign up" />
          </HStack>
        )
      }
    />
  );
}
