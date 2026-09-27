export function Mark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="currentColor" className="text-panel" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="6.5" fill="none" className="stroke-line" />
      <path d="M8 23V14.5h8.5" fill="none" className="stroke-faint" strokeWidth="1.6" />
      <path d="M16.5 14.5V23H24" fill="none" className="stroke-faint" strokeWidth="1.6" />
      <circle cx="8" cy="23" r="2.4" className="fill-info" />
      <circle cx="16.5" cy="14.5" r="2.4" className="fill-accent" />
      <circle cx="24" cy="23" r="2.4" className="fill-ok" />
    </svg>
  );
}
