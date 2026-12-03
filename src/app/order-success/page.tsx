import type { Metadata } from "next";
import OrderPaymentStatus from "@/components/OrderPaymentStatus";
export const metadata: Metadata = { title: "Payment status" };
export default function OrderSuccessPage({
  searchParams,
}: {
  searchParams: { order?: string };
}) {
  if (!searchParams.order)
    return (
      <div className="container success">
        <h1>Order reference missing</h1>
        <p>Open your order history to check the payment status.</p>
      </div>
    );
  return <OrderPaymentStatus orderNumber={searchParams.order} />;
}
