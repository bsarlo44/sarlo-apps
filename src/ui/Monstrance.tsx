import type { SVGProps } from 'react';

export function Monstrance({
  size = 24,
  strokeWidth = 1.6,
  ...props
}: SVGProps<SVGSVGElement> & { size?: number; strokeWidth?: number }) {
  return (
    <svg
      className="monstrance-symbol"
      width={size}
      height={size}
      viewBox="0 0 24 26"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="9" r="3" />
      <circle cx="12" cy="9" r="5" />
      <path d="M12 1v1.5M12 15.5V22M4 9h1.5M18.5 9H20M6.35 3.35l1.1 1.1M16.55 13.55l1.1 1.1M6.35 14.65l1.1-1.1M16.55 4.45l1.1-1.1M9 2l.55 1.3M15 2l-.55 1.3M5 6l1.3.55M17.7 11.45L19 12M5 12l1.3-.55M17.7 6.55L19 6M9 16l.55-1.3M15 16l-.55-1.3M9 22h6M7 25h10M12 22v3" />
    </svg>
  );
}
