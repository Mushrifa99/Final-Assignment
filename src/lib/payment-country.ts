import { headers } from "next/headers";

export type CountryDetection = {
  country: string;
  source: "vercel" | "cloudflare" | "cloudfront" | "ipinfo" | "unknown";
  ip: string | null;
};

function getClientIp(h: Headers): string | null {
  // Only use forwarded IP headers behind a trusted hosting proxy. Do not use this value for auth.
  const direct = h.get("x-real-ip")?.trim();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const candidate = direct || forwarded;
  if (!candidate || candidate.length > 64 || /[^0-9a-fA-F:.]/.test(candidate))
    return null;
  return candidate;
}

export async function detectBuyerCountry(): Promise<CountryDetection> {
  const h = await headers();
  const vercel = h.get("x-vercel-ip-country")?.toUpperCase();
  if (vercel && /^[A-Z]{2}$/.test(vercel))
    return { country: vercel, source: "vercel", ip: null };
  const cloudflare = h.get("cf-ipcountry")?.toUpperCase();
  if (
    cloudflare &&
    /^[A-Z]{2}$/.test(cloudflare) &&
    cloudflare !== "XX" &&
    cloudflare !== "T1"
  )
    return { country: cloudflare, source: "cloudflare", ip: null };
  const cloudfront = h.get("cloudfront-viewer-country")?.toUpperCase();
  if (cloudfront && /^[A-Z]{2}$/.test(cloudfront))
    return { country: cloudfront, source: "cloudfront", ip: null };
  const ip = getClientIp(h);
  if (ip && process.env.IPINFO_TOKEN) {
    try {
      const response = await fetch(
        `https://ipinfo.io/${encodeURIComponent(ip)}/country?token=${encodeURIComponent(process.env.IPINFO_TOKEN)}`,
        { cache: "no-store", signal: AbortSignal.timeout(2500) },
      );
      const country = (await response.text()).trim().toUpperCase();
      if (response.ok && /^[A-Z]{2}$/.test(country))
        return { country, source: "ipinfo", ip };
    } catch {
      /* geolocation is optional */
    }
  }
  return { country: "XX", source: "unknown", ip };
}

export function countryLabel(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "Unknown";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
}
