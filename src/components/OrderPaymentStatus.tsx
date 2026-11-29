
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type PaymentState =
  | "checking"
  | "pending"
  | "paid"
  | "failed"
  | "refunded"
  | "error";

type PaymentResponse = {
  order?: {
    status?: string;
    order_status?: string;
    payment_status?: string;
    paymentStatus?: string;
    order_number?: string;
    total?: number | string;
    currency?: string;
  };
  error?: string;
};

export default function OrderPaymentStatus({
  orderNumber,
}: {
  orderNumber: string;
}) {
  const [status, setStatus] = useState<PaymentState>("checking");
  const [message, setMessage] = useState(
    "Checking your payment with the payment provider..."
  );
  const [amount, setAmount] = useState<string | null>(null);
  const [currency, setCurrency] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let interval: ReturnType<typeof setInterval> | undefined;

    async function checkPayment() {
      try {
        const response = await fetch(
          `/api/payments/status?order=${encodeURIComponent(orderNumber)}`,
          {
            method: "GET",
            cache: "no-store",
            credentials: "include",
          }
        );

        const data = (await response.json()) as PaymentResponse;

        if (!response.ok || !data.order) {
          if (active) {
            setStatus("error");
            setMessage(data.error || "Unable to find this order.");
          }
          return;
        }

        if (!active) return;

        const order = data.order;

        const orderStatus = String(
          order.order_status ?? order.status ?? ""
        ).toLowerCase();

        const paymentStatus = String(
          order.payment_status ?? order.paymentStatus ?? ""
        ).toLowerCase();

        if (order.total !== undefined && order.currency) {
          setAmount(String(order.total));
          setCurrency(order.currency);
        }

        if (orderStatus === "paid" || paymentStatus === "paid") {
          setStatus("paid");
          setMessage("Your payment was successfully confirmed.");
          return;
        }

        if (
          orderStatus === "refunded" ||
          paymentStatus === "refunded"
        ) {
          setStatus("refunded");
          setMessage("This payment has been refunded.");
          return;
        }

        if (
          orderStatus === "cancelled" ||
          paymentStatus === "failed"
        ) {
          setStatus("failed");
          setMessage("Your payment was not completed.");
          return;
        }

        setStatus("pending");
        setMessage(
          "Your payment is still being processed. Please wait..."
        );
      } catch {
        if (active) {
          setStatus("error");
          setMessage("Unable to check payment status. Please try again.");
        }
      }
    }

    checkPayment();

    interval = setInterval(() => {
      if (active) checkPayment();
    }, 3000);

    return () => {
      active = false;
      if (interval) clearInterval(interval);
    };
  }, [orderNumber]);

  const isFinished =
    status === "paid" ||
    status === "failed" ||
    status === "refunded" ||
    status === "error";

  const heading = {
    checking: "Checking payment",
    pending: "Payment processing",
    paid: "Payment successful!",
    failed: "Payment unsuccessful",
    refunded: "Payment refunded",
    error: "Unable to verify payment",
  }[status];

  const symbol = {
    checking: "⏳",
    pending: "⏳",
    paid: "✓",
    failed: "✕",
    refunded: "↩",
    error: "!",
  }[status];

  return (
    <main className="min-h-screen bg-black px-4 py-16 text-white">
      <div className="mx-auto max-w-xl rounded-2xl border border-green-500/30 bg-zinc-950 p-8 text-center shadow-[0_0_35px_rgba(34,197,94,0.12)]">
        <div
          className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border text-3xl ${
            status === "paid"
              ? "border-green-500 text-green-400"
              : status === "failed" || status === "error"
                ? "border-red-500 text-red-400"
                : "border-yellow-500 text-yellow-400"
          }`}
        >
          {symbol}
        </div>

        <h1 className="mb-3 text-2xl font-bold">{heading}</h1>

        <p className="mb-6 text-sm text-gray-300">{message}</p>

        <div className="mb-6 rounded-xl border border-white/10 bg-white/5 p-4 text-left">
          <p className="text-xs text-gray-400">Order number</p>
          <p className="mb-3 break-all font-semibold">{orderNumber}</p>

          {amount !== null && currency && (
            <>
              <p className="text-xs text-gray-400">Order total</p>
              <p className="font-semibold">
                {currency} {amount}
              </p>
            </>
          )}

          <p className="mt-3 text-xs text-gray-400">Payment status</p>
          <p className="font-semibold capitalize">{status}</p>
        </div>

        {!isFinished && (
          <p className="mb-5 text-xs text-gray-500">
            Do not close this page while we check your payment.
          </p>
        )}

        {status === "paid" && (
          <Link
            href="/dashboard/buyer"
            className="inline-block rounded-lg bg-green-500 px-6 py-3 font-semibold text-black transition hover:bg-green-400"
          >
            Go to Dashboard
          </Link>
        )}

        {(status === "failed" || status === "refunded") && (
          <Link
            href="/checkout"
            className="inline-block rounded-lg bg-green-500 px-6 py-3 font-semibold text-black transition hover:bg-green-400"
          >
            Return to Checkout
          </Link>
        )}

        {status === "error" && (
          <button
            onClick={() => window.location.reload()}
            className="rounded-lg bg-green-500 px-6 py-3 font-semibold text-black hover:bg-green-400"
          >
            Check Again
          </button>
        )}

        <div className="mt-7">
          <Link href="/" className="text-sm text-green-400 hover:underline">
            Back to GreenMarket
          </Link>
        </div>
      </div>
    </main>
  );
}
