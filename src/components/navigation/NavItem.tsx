"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";

type NavItemProps = {
  href: string;
  label: string;
  icon: React.ReactNode;
};

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function NavItem({ href, label, icon }: NavItemProps) {
  const pathname = usePathname();
  const active = isActive(pathname, href);

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={[
        "group flex items-center justify-center gap-3 rounded-2xl px-2 py-2 text-sm font-medium transition-colors min-h-[44px]",
        active
          ? "bg-accent/15 text-accent"
          : "text-foreground/70 hover:text-foreground hover:bg-foreground/5",
      ].join(" ")}
    >
      <span
        className={[
          "flex h-6 w-6 items-center justify-center transition-colors",
          active ? "text-accent" : "text-foreground/70 group-hover:text-foreground",
        ].join(" ")}
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="hidden sm:inline">{label}</span>
    </Link>
  );
}

