
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Loader2,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import type { CartItem } from "@/types";

type Gateway = "payhere" | "razorpay" | "stripe";

type GatewayOption = {
  id: Gateway;
  name: string;
  merchantCountry: string;
  currency: string[];
};

type Options = {
  buyerCountry: string;
  buyerCountryName: string;
  provider: Gateway | null;
  availableGateways: GatewayOption[];
  configured: boolean;
  reason: string;
};

type CustomerDetails = {
  name: string;
  phone: string;
  address: string;
  city: string;
  country: string;
};

type CheckoutResponse = {
  provider?: Gateway;
  error?: string;
  actionUrl?: string;
  formFields?: Record<string, string>;
  url?: string;
  keyId?: string;
  amount?: number;
  currency?: string;
  name?: string;
  description?: string;
  razorpayOrderId?: string;
  orderId?: number;
  orderNumber?: string;
  prefill?: Record<string, string>;
};

declare global {
  interface Window {
    Razorpay?: new (
      options: Record<string, unknown>
    ) => {
      open: () => void;
      on: (
        event: string,
        callback: (response: {
          error?: { description?: string };
        }) => void
      ) => void;
    };
  }
}

export default function PaymentActions({
  items,
}: {
  items: CartItem[];
}) {
  const [options, setOptions] = useState<Options | null>(null);
  const [provider, setProvider] = useState<Gateway | "">("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const [customer, setCustomer] = useState<CustomerDetails>({
    name: "",
    phone: "",
    address: "",
    city: "",
    country: "Sri Lanka",
  });

  // Load available payment gateways.
  useEffect(() => {
    let active = true;

    async function loadPaymentOptions() {
      try {
        const response = await fetch("/api/payments/options", {
          method: "GET",
          cache: "no-store",
          credentials: "include",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Could not load payment options."
          );
        }

        if (!active) return;

        setOptions(data as Options);

        setProvider(
          data.provider ||
            data.availableGateways?.[0]?.id ||
            ""
        );
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Could not load payment options."
          );
        }
      }
    }

    loadPaymentOptions();

    return () => {
      active = false;
    };
  }, []);

  const payhereSelected = provider === "payhere";

  // Prepare cart information.
  // Prices are never trusted from the browser.
  const lines = useMemo(
    () =>
      items.map((item) => ({
        kind: item.kind,
        slug: item.slug,
        tier: item.tier,
      })),
    [items]
  );

  const customerValid =
    customer.name.trim().length > 0 &&
    customer.phone.trim().length > 0 &&
    customer.address.trim().length > 0 &&
    customer.city.trim().length > 0 &&
    customer.country.trim().length > 0;

  const canPay =
    items.length > 0 &&
    Boolean(provider) &&
    !busy &&
    (!payhereSelected || customerValid);

  function updateCustomer(
    field: keyof CustomerDetails,
    value: string
  ) {
    setCustomer((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  // PayHere checkout.
  function submitPayHere(data: CheckoutResponse) {
    if (
      typeof data.actionUrl !== "string" ||
      !data.actionUrl.startsWith("https://")
    ) {
      throw new Error("Invalid PayHere payment URL.");
    }

    if (
      !data.formFields ||
      typeof data.formFields !== "object"
    ) {
      throw new Error("PayHere payment fields are missing.");
    }

    const form = document.createElement("form");

    form.method = "POST";
    form.action = data.actionUrl;
    form.style.display = "none";

    Object.entries(data.formFields).forEach(
      ([key, value]) => {
        const input = document.createElement("input");

        input.type = "hidden";
        input.name = key;
        input.value = String(value);

        form.appendChild(input);
      }
    );

    document.body.appendChild(form);

    form.submit();
  }

  // Razorpay checkout.
  function loadRazorpayScript(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (window.Razorpay) {
        resolve();
        return;
      }

      const existingScript = document.querySelector(
        'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
      );

      if (existingScript) {
        existingScript.addEventListener("load", () => resolve(), {
          once: true,
        });

        existingScript.addEventListener(
          "error",
          () => reject(new Error("Razorpay script failed to load.")),
          { once: true }
        );

        return;
      }

      const script = document.createElement("script");

      script.src =
        "https://checkout.razorpay.com/v1/checkout.js";

      script.async = true;

      script.onload = () => resolve();

      script.onerror = () =>
        reject(new Error("Could not load Razorpay Checkout."));

      document.body.appendChild(script);
    });
  }

  async function startRazorpay(data: CheckoutResponse) {
    if (!data.keyId || !data.razorpayOrderId) {
      throw new Error("Razorpay configuration is incomplete.");
    }

    await loadRazorpayScript();

    if (!window.Razorpay) {
      throw new Error("Razorpay Checkout is unavailable.");
    }

    const checkout = new window.Razorpay({
      key: data.keyId,
      amount: data.amount,
      currency: data.currency,
      name: data.name || "GreenMarket",
      description: data.description || "GreenMarket purchase",
      order_id: data.razorpayOrderId,
      prefill: data.prefill || {},
      theme: {
        color: "#22c55e",
      },

      handler: async (result: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      }) => {
        try {
          const verified = await fetch(
            "/api/payments/razorpay/verify",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              credentials: "include",
              body: JSON.stringify({
                orderId: data.orderId,
                ...result,
              }),
            }
          );

          const verifiedData = await verified.json();

          if (!verified.ok) {
            throw new Error(
              verifiedData.error ||
                "Razorpay payment could not be verified."
            );
          }

          if (!data.orderNumber) {
            throw new Error("Order number is missing.");
          }

          window.location.assign(
            `/order-success?order=${encodeURIComponent(
              data.orderNumber
            )}`
          );
        } catch (error) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Payment verification failed."
          );

          setBusy(false);
        }
      },
    });

    checkout.on("payment.failed", (failure) => {
      setMessage(
        failure.error?.description || "Razorpay payment failed."
      );

      setBusy(false);
    });

    checkout.open();
  }

  // Main checkout function.
  async function startPayment() {
    if (!provider || !canPay) return;

    setBusy(true);
    setMessage("");

    try {
      if (items.length === 0) {
        throw new Error("Your shopping cart is empty.");
      }

      if (payhereSelected && !customerValid) {
        throw new Error(
          "Please complete all PayHere billing details."
        );
      }

      const response = await fetch(
        "/api/payments/checkout",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            items: lines,
            provider,
            customer,
          }),
        }
      );

      const data = (await response.json()) as CheckoutResponse;

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to start payment."
        );
      }

      // PayHere.
      if (data.provider === "payhere") {
        submitPayHere(data);
        return;
      }

      // Stripe.
      if (data.provider === "stripe") {
        if (
          typeof data.url !== "string" ||
          !data.url.startsWith("https://")
        ) {
          throw new Error("Invalid Stripe checkout URL.");
        }

        window.location.assign(data.url);
        return;
      }

      // Razorpay.
      if (data.provider === "razorpay") {
        await startRazorpay(data);
        return;
      }

      throw new Error("Unsupported payment gateway.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Payment could not be started."
      );

      setBusy(false);
    }
  }

  return (
    <div className="panel payment-launcher">
      <h3>Payment method</h3>

      {options ? (
        <>
          <p className="muted">
            Detected buyer location:{" "}
            <strong>
              {options.buyerCountryName} ({options.buyerCountry})
            </strong>
            . This is a location hint only.
          </p>

          {options.availableGateways?.length > 0 ? (
            <div className="gateway-list">
              {options.availableGateways.map((gateway) => (
                <label
                  className={`gateway-option ${
                    provider === gateway.id ? "selected" : ""
                  }`}
                  key={gateway.id}
                >
                  <input
                    type="radio"
                    name="gateway"
                    value={gateway.id}
                    checked={provider === gateway.id}
                    disabled={busy}
                    onChange={() => {
                      setProvider(gateway.id);
                      setMessage("");
                    }}
                  />

                  <span>
                    <strong>{gateway.name}</strong>

                    <small>
                      Merchant account: {gateway.merchantCountry}
                      {" · "}
                      {gateway.currency.join(", ")}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <p className="notice">
              {options.reason ||
                "No payment gateways are currently available."}
              {" "}Configure eligible merchant credentials in
              {" "}.env.local.
            </p>
          )}
        </>
      ) : (
        <p>Checking available payment gateways...</p>
      )}

      {payhereSelected && (
        <div className="checkout-fields">
          <h4>Billing details required by PayHere</h4>

          <input
            type="text"
            placeholder="Full name"
            autoComplete="name"
            value={customer.name}
            disabled={busy}
            onChange={(event) =>
              updateCustomer("name", event.target.value)
            }
          />

          <input
            type="tel"
            placeholder="Phone number"
            autoComplete="tel"
            value={customer.phone}
            disabled={busy}
            onChange={(event) =>
              updateCustomer("phone", event.target.value)
            }
          />

          <input
            type="text"
            placeholder="Billing address"
            autoComplete="street-address"
            value={customer.address}
            disabled={busy}
            onChange={(event) =>
              updateCustomer("address", event.target.value)
            }
          />

          <input
            type="text"
            placeholder="City"
            autoComplete="address-level2"
            value={customer.city}
            disabled={busy}
            onChange={(event) =>
              updateCustomer("city", event.target.value)
            }
          />

          <input
            type="text"
            placeholder="Country"
            autoComplete="country-name"
            value={customer.country}
            disabled={busy}
            onChange={(event) =>
              updateCustomer("country", event.target.value)
            }
          />
        </div>
      )}

      {message && (
        <p className="form-error" role="alert">
          {message}
        </p>
      )}

      <button
        className="btn btn-primary payment-submit"
        disabled={!canPay || !options?.configured}
        onClick={startPayment}
        type="button"
      >
        {busy ? (
          <>
            <Loader2 className="spin" size={17} />
            Connecting securely...
          </>
        ) : (
          <>
            <LockKeyhole size={17} />
            Continue to secure payment
          </>
        )}
      </button>

      <div className="trust">
        <span>
          <ShieldCheck size={16} />
          Server-verified payments
        </span>

        <span>
          <LockKeyhole size={16} />
          Card details handled by gateway
        </span>
      </div>

      <p className="muted tiny">
        Your order remains pending until the payment gateway
        sends a valid signed notification and GreenMarket
        verifies the amount, currency and order reference.
      </p>
    </div>
  );
}
