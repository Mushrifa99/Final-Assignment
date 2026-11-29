/** Change the currency here and every price on the website updates. */
export const CURRENCY = "USD";

export function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: CURRENCY,
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}
