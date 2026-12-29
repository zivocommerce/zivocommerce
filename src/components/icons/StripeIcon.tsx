type StripeIconProps = {
  /** Icon height in px; width follows the wide wordmark ratio. */
  size?: number;
  className?: string;
};

/** Stripe-style wordmark in brand blurple (#635BFF). */
export default function StripeIcon({ size = 24, className }: StripeIconProps) {
  const height = size;
  const width = Math.round(size * 3.1);
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 74 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <text
        x="0"
        y="18"
        fill="#635BFF"
        fontFamily='ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
        fontSize="20"
        fontWeight="700"
        letterSpacing="-0.6"
      >
        stripe
      </text>
    </svg>
  );
}
