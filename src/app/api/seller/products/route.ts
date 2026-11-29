
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

const MAX_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

async function saveImage(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Both front and back images are required.");
  }

  if (file.size > MAX_SIZE) {
    throw new Error("Each image must be smaller than 5 MB.");
  }

  const extension = ALLOWED_TYPES[file.type];

  if (!extension) {
    throw new Error("Only JPG, PNG and WebP images are allowed.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  const isJpeg =
    buffer[0] === 0xff && buffer[1] === 0xd8;

  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;

  const isWebp =
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";

  if (
    (extension === "jpg" && !isJpeg) ||
    (extension === "png" && !isPng) ||
    (extension === "webp" && !isWebp)
  ) {
    throw new Error("The uploaded file is not a valid image.");
  }

  const directory = path.join(
    process.cwd(),
    "public",
    "uploads",
    "products"
  );

  await mkdir(directory, { recursive: true });

  const filename = `${randomUUID()}.${extension}`;

  await writeFile(path.join(directory, filename), buffer);

  return `/uploads/products/${filename}`;
}

async function removeImage(imageUrl: string | null) {
  if (!imageUrl) return;

  const filename = path.basename(imageUrl);

  const filePath = path.join(
    process.cwd(),
    "public",
    "uploads",
    "products",
    filename
  );

  try {
    await unlink(filePath);
  } catch {
    // Ignore cleanup errors.
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { error: "Sign in first." },
      { status: 401 }
    );
  }

  if (!user.roles.includes("seller")) {
    return NextResponse.json(
      { error: "Seller access must be approved by an admin." },
      { status: 403 }
    );
  }

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid form data." },
      { status: 400 }
    );
  }

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const price = Number(formData.get("price"));
  const category = String(formData.get("category") ?? "").trim();
  const type = String(formData.get("type") ?? "ebook").trim();
  const currency = String(formData.get("currency") ?? "USD").toUpperCase();

  if (!["USD", "LKR", "INR", "EUR", "GBP"].includes(currency)) {
    return NextResponse.json(
      { error: "Unsupported currency." },
      { status: 400 }
    );
  }

  if (
    title.length < 4 ||
    title.length > 200 ||
    description.length < 20 ||
    description.length > 10000 ||
    !Number.isFinite(price) ||
    price < 0.5 ||
    price > 10000
  ) {
    return NextResponse.json(
      { error: "Check the title, description and price." },
      { status: 400 }
    );
  }

  let frontImageUrl: string | null = null;
  let backImageUrl: string | null = null;

  try {
    const [categories] = await db().execute<
      (RowDataPacket & { id: number })[]
    >(
      "SELECT id FROM categories WHERE slug = ? LIMIT 1",
      [category]
    );

    if (!categories[0]) {
      return NextResponse.json(
        { error: "Select a valid category." },
        { status: 400 }
      );
    }

    frontImageUrl = await saveImage(formData.get("frontImage"));
    backImageUrl = await saveImage(formData.get("backImage"));

    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 120) +
      "-" +
      Date.now();

    const [result] = await db().execute<ResultSetHeader>(
      `INSERT INTO products (
        seller_id,
        category_id,
        slug,
        title,
        description,
        type,
        price,
        currency,
        front_image,
        back_image,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        user.id,
        categories[0].id,
        slug,
        title,
        description,
        type,
        price,
        currency,
        frontImageUrl,
        backImageUrl,
      ]
    );

    return NextResponse.json(
      {
        ok: true,
        id: result.insertId,
        status: "pending",
        frontImage: frontImageUrl,
        backImage: backImageUrl,
        message: "Product uploaded successfully. Waiting for admin approval.",
      },
      { status: 201 }
    );
  } catch (error) {
    await removeImage(frontImageUrl);
    await removeImage(backImageUrl);

    console.error("Product submission error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Could not save the product.";

    const validationError =
      message.includes("image") ||
      message.includes("Image");

    return NextResponse.json(
      { error: message },
      { status: validationError ? 400 : 500 }
    );
  }
}