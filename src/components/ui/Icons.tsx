import type { ReactNode } from 'react';

function Icon({ children, className = 'size-6' }: { children: ReactNode; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

interface IconProps {
  className?: string;
}

/** A blood drop. */
export const GlucoseIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 3c3.5 4.2 6 7.2 6 10.5a6 6 0 0 1-12 0C6 10.2 8.5 7.2 12 3z" />
  </Icon>
);

/** A pen injector. */
export const InsulinIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M14 4l6 6M12.5 5.5l6 6-9 9-6-6 9-9zM8 10l6 6M3 21l3-3" />
  </Icon>
);

/** A fork and knife. */
export const MealIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M7 3v7M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-2.2 1.5-3 4-3 7v3h3" />
  </Icon>
);

/** A sun on the horizon, for today. */
export const TodayIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <circle cx="12" cy="13" r="4" />
    <path d="M12 3v2M4.2 7.2l1.4 1.4M19.8 7.2l-1.4 1.4M2 20h20" />
  </Icon>
);

export const SettingsIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </Icon>
);

/** A circular arrow, for refreshing the app. */
export const RefreshIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" />
  </Icon>
);

/** A coffee cup with steam, for breakfast. */
export const BreakfastIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M4 10h12v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-4zM16 11h1.5a2.5 2.5 0 0 1 0 5H16M7 3v3M11 3v3" />
  </Icon>
);

/** A midday sun, for lunch. */
export const LunchIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Icon>
);

/** A plate, for dinner. */
export const DinnerIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
  </Icon>
);

/** An apple, for a snack. */
export const SnackIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 8c-2-1.5-6-1-6 3.5 0 4 2.5 9.5 6 9.5s6-5.5 6-9.5C18 7 14 6.5 12 8zM12 8c0-2 1-3.5 3-4.5" />
  </Icon>
);

/** A crescent moon with a star, for the late meal. */
export const FourthMealIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M19 14.5A8 8 0 1 1 9.5 5a6.5 6.5 0 0 0 9.5 9.5zM18 3v4M16 5h4" />
  </Icon>
);

/** A page with text lines, for the report. */
export const ReportIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5zM14 3v5h5M9 13h6M9 17h6" />
  </Icon>
);

/** A wheat ear. */
export const CarbsIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 22V9M12 9c-2.5 0-4-1.5-4-4 2.5 0 4 1.5 4 4zM12 9c2.5 0 4-1.5 4-4-2.5 0-4 1.5-4 4zM12 15c-2.5 0-4-1.5-4-4 2.5 0 4 1.5 4 4zM12 15c2.5 0 4-1.5 4-4-2.5 0-4 1.5-4 4zM12 2v3" />
  </Icon>
);

/** A drumstick. */
export const ProteinIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M15 3a6 6 0 0 1 4.2 10.2c-1.6 1.6-4 2-6.2 1.2L9.5 17.5 7 15l3-3.5C9.2 9.3 9.6 6.9 11.2 5.3A6 6 0 0 1 15 3zM7 15l-3.5 3.5M5 19.5l1.5 1.5M2.5 17l1.5 1.5" />
  </Icon>
);

/** An oil drop with a highlight curve, distinct from the blood drop. */
export const FatIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 3c3.5 4.2 6 7.2 6 10.5a6 6 0 0 1-12 0C6 10.2 8.5 7.2 12 3zM9.5 14a2.5 2.5 0 0 0 2 2.5" />
  </Icon>
);

/** A flame. */
export const CaloriesIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 22a7 7 0 0 0 7-7c0-3.5-2.5-5.5-3.5-8-1.5 1-2.5 2.5-2.5 4-1-1-2-3-1.5-6C8 6 5 10 5 15a7 7 0 0 0 7 7z" />
  </Icon>
);
