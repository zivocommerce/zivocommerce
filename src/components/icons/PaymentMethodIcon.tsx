import { Science } from "@mui/icons-material";
import PayPalIcon from "@/components/icons/PayPalIcon";
import StripeIcon from "@/components/icons/StripeIcon";
import type { PaymentMethodDisplay } from "@/lib/payment/getPaymentMethodDisplay";

type PaymentMethodIconProps = {
  type: PaymentMethodDisplay["type"];
  size?: number;
};

/** Storefront icon for a known checkout payment method. */
export default function PaymentMethodIcon({
  type,
  size = 20,
}: PaymentMethodIconProps) {
  if (type === "stripe") {
    return <StripeIcon size={size} />;
  }
  if (type === "paypal") {
    return <PayPalIcon size={size} />;
  }
  return <Science sx={{ fontSize: size }} aria-hidden />;
}
