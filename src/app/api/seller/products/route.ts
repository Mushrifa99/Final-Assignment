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
    throw new Error("Please select a valid image.");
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
    // Ignore missing files and cleanup errors.
  }
}

function makeSlug(title: string) {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 120) +
    "-" +
    randomUUID().slice(0, 8)
  );
}

async function sellerCheck() {
  const user = await getCurrentUser();

  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Please sign in." },
        { status: 401 }
      ),
    };
  }

  if (!user.roles?.includes("seller")) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Seller access required." },
        { status: 403 }
      ),
    };
  }

  return { user, response: null };
}

// GET SELLER PRODUCTS
export async function GET() {
  const { user, response } = await sellerCheck();

  if (response) return response;

  if (!user) {
    return NextResponse.json(
      { error: "Please sign in." },
      { status: 401 }
    );
  }

  try {
    const [products] = await db().execute<RowDataPacket[]>(
      `SELECT
        p.id,
        p.slug,
        p.title,
        p.description,
        p.type,
        p.price,
        p.old_price,
        p.currency,
        p.status,
        p.front_image,
        p.back_image,
        c.slug AS category
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.seller_id = ?
      ORDER BY p.created_at DESC`,
      [user.id]
    );

    return NextResponse.json({
      ok: true,
      products,
    });
  } catch (error) {
    console.error("GET seller products error:", error);

    return NextResponse.json(
      { error: "Could not load seller products." },
      { status: 500 }
    );
  }
}

// CREATE PRODUCT
export async function POST(request: Request) {
  const { user, response } = await sellerCheck();

  if (response) return response;

  if (!user) {
    return NextResponse.json(
      { error: "Please sign in." },
      { status: 401 }
    );
  }

  let frontImageUrl: string | null = null;
  let backImageUrl: string | null = null;

  try {
    const formData = await request.formData();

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

    const slug = makeSlug(title);

    const [result] = await db().execute<ResultSetHeader>(
      `INSERT INTO products (
        seller_id, category_id, slug, title, description,
        type, price, currency, front_image, back_image, status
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

    return NextResponse.json(
      { error: message },
      { status: 400 }
    );
  }
}

// EDIT PRODUCT - NO RE-APPROVAL REQUIRED
export async function PATCH(request: Request) {
  const { user, response } = await sellerCheck();

  if (response) return response;

  if (!user) {
    return NextResponse.json(
      { error: "Please sign in." },
      { status: 401 }
    );
  }

  let newFrontImage: string | null = null;
  let newBackImage: string | null = null;
  let updateCompleted = false;

  try {
    const formData = await request.formData();

    const id = Number(formData.get("productId"));
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const price = Number(formData.get("price"));
    const category = String(formData.get("category") ?? "").trim();
    const type = String(formData.get("type") ?? "ebook").trim();
    const currency = String(formData.get("currency") ?? "USD").toUpperCase();

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      title.length < 4 ||
      title.length > 200 ||
      description.length < 20 ||
      description.length > 10000 ||
      !Number.isFinite(price) ||
      price < 0.5 ||
      price > 10000 ||
      !["USD", "LKR", "INR", "EUR", "GBP"].includes(currency)
    ) {
      return NextResponse.json(
        { error: "Please check your product details." },
        { status: 400 }
      );
    }

    const [existingRows] = await db().execute<
      (RowDataPacket & {
        id: number;
        front_image: string | null;
        back_image: string | null;
      })[]
    >(
      `SELECT id, front_image, back_image
       FROM products
       WHERE id = ? AND seller_id = ?
       LIMIT 1`,
      [id, user.id]
    );

    const existing = existingRows[0];

    if (!existing) {
      return NextResponse.json(
        { error: "Product not found or you do not own it." },
        { status: 404 }
      );
    }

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

    const frontFile = formData.get("frontImage");
    const backFile = formData.get("backImage");

    if (frontFile && !(frontFile instanceof File)) {
      return NextResponse.json(
        { error: "Invalid front image." },
        { status: 400 }
      );
    }

    if (backFile && !(backFile instanceof File)) {
      return NextResponse.json(
        { error: "Invalid back image." },
        { status: 400 }
      );
    }

    if (frontFile instanceof File && frontFile.size > 0) {
      newFrontImage = await saveImage(frontFile);
    }

    if (backFile instanceof File && backFile.size > 0) {
      newBackImage = await saveImage(backFile);
    }

    const frontImage = newFrontImage ?? existing.front_image;
    const backImage = newBackImage ?? existing.back_image;

    const [result] = await db().execute<ResultSetHeader>(
      `UPDATE products
       SET category_id = ?,
           slug = ?,
           title = ?,
           description = ?,
           type = ?,
           price = ?,
           currency = ?,
           front_image = ?,
           back_image = ?
       WHERE id = ? AND seller_id = ?`,
      [
        categories[0].id,
        makeSlug(title),
        title,
        description,
        type,
        price,
        currency,
        frontImage,
        backImage,
        id,
        user.id,
      ]
    );

    if (result.affectedRows === 0) {
      throw new Error("Product could not be updated.");
    }

    updateCompleted = true;

    if (newFrontImage && existing.front_image) {
      await removeImage(existing.front_image);
    }

    if (newBackImage && existing.back_image) {
      await removeImage(existing.back_image);
    }

    return NextResponse.json({
      ok: true,
      message: "Product updated successfully. No new admin approval is required.",
    });
  } catch (error) {
    if (!updateCompleted) {
      await removeImage(newFrontImage);
      await removeImage(newBackImage);
    }

    console.error("Product update error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not update product.",
      },
      { status: 500 }
    );
  }
}

// DELETE PRODUCT - PROTECT PURCHASE HISTORY
export async function DELETE(request: Request) {
  const { user, response } = await sellerCheck();

  if (response) return response;

  if (!user) {
    return NextResponse.json(
      { error: "Please sign in." },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid product ID." },
        { status: 400 }
      );
    }

    const [rows] = await db().execute<
      (RowDataPacket & {
        front_image: string | null;
        back_image: string | null;
      })[]
    >(
      `SELECT front_image, back_image
       FROM products
       WHERE id = ? AND seller_id = ?
       LIMIT 1`,
      [id, user.id]
    );

    if (!rows[0]) {
      return NextResponse.json(
        { error: "Product not found or you do not own it." },
        { status: 404 }
      );
    }

    const [orderRows] = await db().execute<
      (RowDataPacket & { total: number })[]
    >(
      "SELECT COUNT(*) AS total FROM order_items WHERE product_id = ?",
      [id]
    );

    if (Number(orderRows[0]?.total ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            "This product has purchase records and cannot be permanently deleted.",
        },
        { status: 409 }
      );
    }

    const [result] = await db().execute<ResultSetHeader>(
      `DELETE FROM products
       WHERE id = ? AND seller_id = ?`,
      [id, user.id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { error: "Product could not be deleted." },
        { status: 404 }
      );
    }

    await removeImage(rows[0].front_image);
    await removeImage(rows[0].back_image);

    return NextResponse.json({
      ok: true,
      message: "Product deleted successfully.",
    });
  } catch (error) {
    console.error("Product delete error:", error);

    return NextResponse.json(
      { error: "Could not delete product." },
      { status: 500 }
    );
  }
}