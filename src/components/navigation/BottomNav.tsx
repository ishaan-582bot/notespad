"use client";

import NavItem from "@/components/navigation/NavItem";
import { motion } from "framer-motion";
import { usePathname } from "next/navigation";

function IconFeed() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M4 6h16" />
      <path d="M4 12h10" />
      <path d="M4 18h16" />
    </svg>
  );
}

function IconNotebook() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M8 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M8 7h10" />
      <path d="M8 11h10" />
      <path d="M8 15h6" />
    </svg>
  );
}

function IconAlbum() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <rect x="3" y="6" width="18" height="14" rx="3" />
      <path d="M8 10h.01" />
      <path d="M8 10l4 4 2-2 3 3" />
    </svg>
  );
}

function IconDrawing() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M12 19l7-7-7-7-7 7 7 7Z" />
      <path d="M12 19V5" />
      <path d="M5 12h14" />
    </svg>
  );
}

function IconVoice() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M12 14a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v4a4 4 0 0 0 4 4Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <path d="M12 19v2" />
    </svg>
  );
}

function IconCapsule() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" />
      <path d="M8.5 13a3.5 3.5 0 0 0 7 0" />
      <path d="M12 9v4" />
    </svg>
  );
}

function IconProfile() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M20 21a8 8 0 1 0-16 0" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

export default function BottomNav() {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Feed", icon: <IconFeed /> },
    { href: "/notebook", label: "Notebook", icon: <IconNotebook /> },
    { href: "/album", label: "Album", icon: <IconAlbum /> },
    { href: "/drawing", label: "Drawing", icon: <IconDrawing /> },
    { href: "/voice", label: "Voice", icon: <IconVoice /> },
    { href: "/capsule", label: "Capsule", icon: <IconCapsule /> },
    { href: "/profile", label: "Profile", icon: <IconProfile /> },
  ];

  const activeIndex = navItems.findIndex(item => 
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
  );

  return (
    <div className="lg:hidden fixed bottom-0 inset-x-0 z-50">
      {/* Premium Glassmorphism Container */}
      <div className="mx-4 mb-6 rounded-[2.5rem] bg-background/80 backdrop-blur-2xl border border-foreground/10 shadow-2xl overflow-hidden shadow-black/5">
        <nav className="relative h-[72px] px-2 flex items-center">
          {/* Sliding Indicator Background */}
          {activeIndex !== -1 && (
            <motion.div
              layoutId="nav-indicator"
              className="absolute h-12 rounded-2xl bg-accent/10"
              initial={false}
              transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
              style={{
                width: `calc((100% - 16px) / ${navItems.length})`,
                left: `calc(8px + (${activeIndex} * (100% - 16px) / ${navItems.length}))`,
              }}
            />
          )}

          <div className="grid w-full grid-cols-7 relative">
            {navItems.map((item) => (
              <NavItem key={item.href} href={item.href} label={item.label} icon={item.icon} />
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}


