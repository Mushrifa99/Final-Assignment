
import {
  createHmac,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";

const scrypt = promisify(scryptCallback);

const COOKIE_NAME = "gm_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

const secret = () => {
  const value = process.env.AUTH_SECRET;

  if (!value || value.length < 32) {
    throw new Error(
      "AUTH_SECRET must be configured with at least 32 characters."
    );
  }

  return value;
};

export type AppRole = "buyer" | "seller" | "admin";

export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  primaryRole: AppRole;
  roles: AppRole[];
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = (await scrypt(password, salt, 64)) as Buffer;

  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  stored: string
): Promise<boolean> {
  const [scheme, saltHex, hashHex] = stored.split("$");

  if (scheme !== "scrypt" || !saltHex || !hashHex) {
    return false;
  }

  try {
    const expected = Buffer.from(hashHex, "hex");
    const actual = (await scrypt(
      password,
      Buffer.from(saltHex, "hex"),
      expected.length
    )) as Buffer;

    return (
      expected.length === actual.length &&
      timingSafeEqual(expected, actual)
    );
  } catch {
    return false;
  }
}

function sign(payload: string): string {
  return createHmac("sha256", secret())
    .update(payload)
    .digest("base64url");
}

export function createSessionToken(userId: number): string {
  const payload = `${userId}.${Math.floor(Date.now() / 1000) + SESSION_SECONDS}`;

  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token?: string): number | null {
  if (!token) return null;

  const [idText, expText, signature] = token.split(".");

  if (
    !idText ||
    !expText ||
    !signature ||
    !/^\d+$/.test(idText) ||
    !/^\d+$/.test(expText)
  ) {
    return null;
  }

  const payload = `${idText}.${expText}`;
  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);

  if (
    expected.length !== received.length ||
    !timingSafeEqual(expected, received)
  ) {
    return null;
  }

  if (Number(expText) <= Math.floor(Date.now() / 1000)) {
    return null;
  }

  return Number(idText);
}

export async function setSessionCookie(userId: number) {
  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAME, createSessionToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  const userId = verifySessionToken(token);

  if (!userId) return null;

  const [rows] = await db().execute<
    (RowDataPacket & {
      id: number;
      name: string;
      email: string;
      status: string;
    })[]
  >(
    `SELECT id, name, email, status
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [userId]
  );

  const user = rows[0];

  if (!user || user.status !== "active") {
    return null;
  }

  const [roleRows] = await db().execute<
    (RowDataPacket & { role: AppRole })[]
  >(
    `SELECT role
     FROM user_roles
     WHERE user_id = ?
       AND status = 'active'
       AND role IN ('buyer', 'seller', 'admin')`,
    [userId]
  );

  const roles = [...new Set(roleRows.map((item) => item.role))];

  // Never grant access using users.primary_role.
  // Only active roles from user_roles are allowed.
  if (roles.length === 0) {
    return null;
  }

  // Default dashboard priority: Admin, then Seller, then Buyer.
  const primaryRole: AppRole = roles.includes("admin")
    ? "admin"
    : roles.includes("seller")
      ? "seller"
      : "buyer";

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    primaryRole,
    roles,
  };
}

export function dashboardForRole(role: AppRole): string {
  const routes: Record<AppRole, string> = {
    buyer: "/dashboard/buyer",
    seller: "/dashboard/seller",
    admin: "/dashboard/admin",
  };

  return routes[role];
}