import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 20, children, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const SearchIcon = (p: IconProps) => (
  <Icon {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></Icon>
);
export const BagIcon = (p: IconProps) => (
  <Icon strokeWidth={1.7} {...p}><path d="M6 7h12l-1 13H7L6 7z" /><path d="M9 7a3 3 0 0 1 6 0" /></Icon>
);
export const ChevronDownIcon = (p: IconProps) => (
  <Icon strokeWidth={2} {...p}><path d="M6 9l6 6 6-6" /></Icon>
);
export const ClockIcon = (p: IconProps) => (
  <Icon strokeWidth={2} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Icon>
);
export const AlertIcon = (p: IconProps) => (
  <Icon strokeWidth={2} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></Icon>
);
export const CheckIcon = (p: IconProps) => (
  <Icon strokeWidth={2} {...p}><circle cx="12" cy="12" r="9" /><path d="M8 12l3 3 5-6" /></Icon>
);
export const LockIcon = (p: IconProps) => (
  <Icon {...p}><rect x="4" y="11" width="16" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Icon>
);
export const CakeIcon = (p: IconProps) => (
  <Icon strokeWidth={1.5} {...p}>
    <path d="M4 20h16M5 20v-6h14v6M12 14V9M12 9c-1.2-1.4-1.2-2.6 0-4 1.2 1.4 1.2 2.6 0 4zM5 14c2 1.5 4 1.5 7 0 3 1.5 5 1.5 7 0" />
  </Icon>
);
export const ArrowLeftIcon = (p: IconProps) => (
  <Icon strokeWidth={2} {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></Icon>
);
export const ImageIcon = (p: IconProps) => (
  <Icon {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M21 16l-5-5-8 9" /></Icon>
);
export const ChevronLeftIcon = (p: IconProps) => (
  <Icon strokeWidth={2} {...p}><path d="M15 6l-6 6 6 6" /></Icon>
);
export const ChevronRightIcon = (p: IconProps) => (
  <Icon strokeWidth={2} {...p}><path d="M9 6l6 6-6 6" /></Icon>
);
