type PayPalIconProps = {
  /** Icon height in px; width follows the wide wordmark ratio. */
  size?: number;
  className?: string;
};

/** PayPal-style wordmark in brand cyan (#009CDE), readable on dark and light. */
export default function PayPalIcon({ size = 24, className }: PayPalIconProps) {
  const height = size;
  const width = Math.round(size * 3.8);
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 90 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <text
        x="0"
        y="18"
        fill="#009CDE"
        fontFamily='ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
        fontSize="20"
        fontWeight="700"
        fontStyle="italic"
        letterSpacing="-0.4"
      >
        PayPal
      </text>
    </svg>
  );
}
