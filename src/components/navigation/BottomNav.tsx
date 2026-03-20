import NavItem from "@/components/navigation/NavItem";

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
  return (
    <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-background/90 backdrop-blur border-t border-foreground/10">
      <nav className="h-[84px] px-2">
        <div className="grid h-full grid-cols-7">
          <NavItem href="/" label="Feed" icon={<IconFeed />} />
          <NavItem href="/notebook" label="Notebook" icon={<IconNotebook />} />
          <NavItem href="/album" label="Album" icon={<IconAlbum />} />
          <NavItem
            href="/drawing"
            label="Drawing Board"
            icon={<IconDrawing />}
          />
          <NavItem href="/voice" label="Voice Notes" icon={<IconVoice />} />
          <NavItem
            href="/capsule"
            label="Time Capsule"
            icon={<IconCapsule />}
          />
          <NavItem href="/profile" label="Profile" icon={<IconProfile />} />
        </div>
      </nav>
    </div>
  );
}

