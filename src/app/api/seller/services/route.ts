import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

const allowedCurrencies = ["USD", "LKR", "INR", "EUR", "GBP"];
const expectedNames = ["Basic", "Standard", "Premium"] as const;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

type PackageName = (typeof expectedNames)[number];

type PackageInput = {
  name: PackageName;
  price: string | number;
  oldPrice?: string | number | null;
  delivery: string;
  features: string[];
};

type CategoryRow = RowDataPacket & {
  id: number;
};

type ExistingService = RowDataPacket & {
  id: number;
  image: string | null;
};

type ServiceRow = RowDataPacket & {
  id: number;
  slug: string;
  title: string;
  tagline: string | null;
  summary: string | null;
  description: string | null;
  image: string | null;
  status: string;
  created_at: Date;
  tier_id: number | null;
  tier_name: PackageName | null;
  price: number | string | null;
  old_price: number | string | null;
  currency: string | null;
  delivery: string | null;
  features: string | string[] | null;
};

const imageTypes = [
  {
    mime: "image/jpeg",
    extension: "jpg",
    signature: (buffer: Buffer) =>
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff,
  },
  {
    mime: "image/png",
    extension: "png",
    signature: (buffer: Buffer) =>
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      ),
  },
  {
    mime: "image/webp",
    extension: "webp",
    signature: (buffer: Buffer) =>
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP",
  },
];

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 130);
}

function makeSlug(title: string) {
  return `${slugify(title)}-${randomUUID().slice(0, 8)}`;
}

async function sellerCheck() {
  const user = await getCurrentUser();

  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Please log in." },
        { status: 401 }
      ),
    };
  }

  if (!user.roles?.includes("seller")) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Seller permission is required." },
        { status: 403 }
      ),
    };
  }

  return { user, response: null };
}

async function saveServiceImage(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Please upload a valid service image.");
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Image size must be less than 5MB.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  const detectedType = imageTypes.find(
    (type) => type.mime === file.type && type.signature(buffer)
  );

  if (!detectedType) {
    throw new Error("Only valid JPG, PNG and WebP images are allowed.");
  }

  const directory = path.join(
    process.cwd(),
    "public",
    "uploads",
    "services"
  );

  await mkdir(directory, { recursive: true });

  const filename = `${randomUUID()}.${detectedType.extension}`;
  const imagePath = path.join(directory, filename);

  await writeFile(imagePath, buffer);

  return {
    imageUrl: `/uploads/services/${filename}`,
    imagePath,
  };
}

async function removeServiceImage(imageUrl: string | null) {
  if (!imageUrl) return;

  const filename = path.basename(imageUrl);

  const imagePath = path.join(
    process.cwd(),
    "public",
    "uploads",
    "services",
    filename
  );

  await unlink(imagePath).catch(() => undefined);
}

function validatePackages(packages: PackageInput[]) {
  if (
    !Array.isArray(packages) ||
    packages.length !== 3 ||
    !expectedNames.every((name) =>
      packages.some((item) => item?.name === name)
    )
  ) {
    return "Please provide Basic, Standard and Premium packages.";
  }

  for (const item of packages) {
    const price = Number(item.price);

    const oldPrice =
      item.oldPrice === "" || item.oldPrice == null
        ? null
        : Number(item.oldPrice);

    if (!Number.isFinite(price) || price < 0.5 || price > 10000) {
      return `Invalid price for the ${item.name} package.`;
    }

    if (
      oldPrice !== null &&
      (!Number.isFinite(oldPrice) ||
        oldPrice <= price ||
        oldPrice > 10000)
    ) {
      return `Invalid old price for the ${item.name} package.`;
    }

    if (
      typeof item.delivery !== "string" ||
      item.delivery.trim().length === 0 ||
      item.delivery.length > 80
    ) {
      return `Enter delivery information for ${item.name}.`;
    }

    if (
      !Array.isArray(item.features) ||
      item.features.length === 0 ||
      item.features.length > 30 ||
      item.features.some(
        (feature) =>
          typeof feature !== "string" ||
          feature.trim().length === 0 ||
          feature.length > 200
      )
    ) {
      return `Enter valid features for ${item.name}.`;
    }
  }

  return null;
}

async function readPackages(formData: FormData) {
  const packagesText = formData.get("packages");

  if (typeof packagesText !== "string") {
    throw new Error("Service packages are required.");
  }

  let packages: PackageInput[];

  try {
    packages = JSON.parse(packagesText);
  } catch {
    throw new Error("Invalid package information.");
  }

  const validationError = validatePackages(packages);

  if (validationError) {
    throw new Error(validationError);
  }

  return packages;
}

function validateServiceDetails(formData: FormData) {
  const title = String(formData.get("title") || "").trim();
  const tagline = String(formData.get("tagline") || "").trim();
  const category = String(formData.get("category") || "").trim();
  const summary = String(formData.get("summary") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const currency = String(
    formData.get("currency") || "USD"
  ).toUpperCase();

  if (title.length < 4 || title.length > 200) {
    throw new Error("Title must contain 4 to 200 characters.");
  }

  if (tagline.length > 255) {
    throw new Error("Tagline cannot exceed 255 characters.");
  }

  if (summary.length < 15 || summary.length > 255) {
    throw new Error("Summary must contain 15 to 255 characters.");
  }

  if (description.length < 20 || description.length > 10000) {
    throw new Error("Description must contain 20 to 10,000 characters.");
  }

  if (!allowedCurrencies.includes(currency)) {
    throw new Error("Invalid currency selected.");
  }

  if (!category) {
    throw new Error("Please select a service category.");
  }

  return {
    title,
    tagline,
    category,
    summary,
    description,
    currency,
  };
}

// GET SELLER SERVICES
export async function GET() {
  const { user, response } = await sellerCheck();

  if (response) return response;

  if (!user) {
    return NextResponse.json(
      { error: "Please log in." },
      { status: 401 }
    );
  }

  try {
    const [rows] = await db().execute<ServiceRow[]>(
      `SELECT
        s.id,
        s.slug,
        s.title,
        s.tagline,
        s.summary,
        s.description,
        s.image,
        s.status,
        s.created_at,
        t.id AS tier_id,
        t.name AS tier_name,
        t.price,
        t.old_price,
        t.currency,
        t.delivery,
        t.features
      FROM services s
      LEFT JOIN service_tiers t ON t.service_id = s.id
      WHERE s.seller_id = ?
      ORDER BY s.created_at DESC,
        FIELD(t.name, 'Basic', 'Standard', 'Premium')`,
      [user.id]
    );

    const servicesMap = new Map<number, any>();

    for (const row of rows) {
      if (!servicesMap.has(row.id)) {
        servicesMap.set(row.id, {
          id: row.id,
          slug: row.slug,
          title: row.title,
          tagline: row.tagline,
          summary: row.summary,
          description: row.description,
          image: row.image,
          status: row.status,
          created_at: row.created_at,
          packages: [],
        });
      }

      if (row.tier_id !== null && row.tier_name) {
        let features: string[] = [];

        try {
          features =
            typeof row.features === "string"
              ? JSON.parse(row.features)
              : Array.isArray(row.features)
                ? row.features
                : [];
        } catch {
          features = [];
        }

        servicesMap.get(row.id).packages.push({
          id: row.tier_id,
          name: row.tier_name,
          price: row.price,
          oldPrice: row.old_price,
          currency: row.currency,
          delivery: row.delivery,
          features,
        });
      }
    }

    return NextResponse.json({
      success: true,
      services: Array.from(servicesMap.values()),
    });
  } catch (error) {
    console.error("GET seller services error:", error);

    return NextResponse.json(
      { error: "Could not load your services." },
      { status: 500 }
    );
  }
}

// CREATE SERVICE
export async function POST(request: NextRequest) {
  let savedImagePath: string | null = null;
  let connection: PoolConnection | null = null;

  try {
    const { user, response } = await sellerCheck();

    if (response) return response;

    if (!user) {
      return NextResponse.json(
        { error: "Please log in." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const details = validateServiceDetails(formData);
    const packages = await readPackages(formData);

    const [categoryRows] = await db().execute<CategoryRow[]>(
      "SELECT id FROM categories WHERE slug = ? LIMIT 1",
      [details.category]
    );

    if (!categoryRows[0]) {
      return NextResponse.json(
        { error: "Selected category was not found." },
        { status: 400 }
      );
    }

    const imageResult = await saveServiceImage(formData.get("image"));
    savedImagePath = imageResult.imagePath;

    connection = await db().getConnection();
    await connection.beginTransaction();

    const [serviceResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO services
        (seller_id, category_id, slug, title, tagline, summary, description, image, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        user.id,
        categoryRows[0].id,
        makeSlug(details.title),
        details.title,
        details.tagline || null,
        details.summary,
        details.description,
        imageResult.imageUrl,
      ]
    );

    const serviceId = serviceResult.insertId;

    for (const name of expectedNames) {
      const item = packages.find((entry) => entry.name === name)!;

      const oldPrice =
        item.oldPrice === "" || item.oldPrice == null
          ? null
          : Number(item.oldPrice);

      await connection.execute(
        `INSERT INTO service_tiers
          (service_id, name, price, old_price, currency, delivery, features)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          serviceId,
          name,
          Number(item.price),
          oldPrice,
          details.currency,
          item.delivery.trim(),
          JSON.stringify(item.features.map((feature) => feature.trim())),
        ]
      );
    }

    await connection.commit();

    return NextResponse.json(
      {
        success: true,
        message: "Service submitted for admin approval.",
        serviceId,
        status: "pending",
      },
      { status: 201 }
    );
  } catch (error) {
    if (connection) {
      await connection.rollback().catch(() => undefined);
    }

    if (savedImagePath) {
      await unlink(savedImagePath).catch(() => undefined);
    }

    console.error("Service upload error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to upload service.",
      },
      { status: 400 }
    );
  } finally {
    connection?.release();
  }
}

// EDIT SERVICE - NO RE-APPROVAL REQUIRED
export async function PATCH(request: NextRequest) {
  let newImagePath: string | null = null;
  let newImageUrl: string | null = null;
  let connection: PoolConnection | null = null;
  let updateCompleted = false;

  try {
    const { user, response } = await sellerCheck();

    if (response) return response;

    if (!user) {
      return NextResponse.json(
        { error: "Please log in." },
        { status: 401 }
      );
    }

    const formData = await request.formData();

    const serviceId = Number(formData.get("serviceId"));

    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      return NextResponse.json(
        { error: "Invalid service ID." },
        { status: 400 }
      );
    }

    const details = validateServiceDetails(formData);
    const packages = await readPackages(formData);

    const [existingRows] = await db().execute<ExistingService[]>(
      `SELECT id, image
       FROM services
       WHERE id = ? AND seller_id = ?
       LIMIT 1`,
      [serviceId, user.id]
    );

    const existing = existingRows[0];

    if (!existing) {
      return NextResponse.json(
        { error: "Service not found or you do not own it." },
        { status: 404 }
      );
    }

    const [categoryRows] = await db().execute<CategoryRow[]>(
      "SELECT id FROM categories WHERE slug = ? LIMIT 1",
      [details.category]
    );

    if (!categoryRows[0]) {
      return NextResponse.json(
        { error: "Selected category was not found." },
        { status: 400 }
      );
    }

    const imageFile = formData.get("image");

    if (imageFile && !(imageFile instanceof File)) {
      return NextResponse.json(
        { error: "Invalid service image." },
        { status: 400 }
      );
    }

    let imageUrl = existing.image;

    if (imageFile instanceof File && imageFile.size > 0) {
      const imageResult = await saveServiceImage(imageFile);
      newImagePath = imageResult.imagePath;
      newImageUrl = imageResult.imageUrl;
      imageUrl = newImageUrl;
    }

    connection = await db().getConnection();
    await connection.beginTransaction();

    // Do not update the service status.
    // Approved services remain approved after editing.
    await connection.execute(
      `UPDATE services
       SET category_id = ?,
           slug = ?,
           title = ?,
           tagline = ?,
           summary = ?,
           description = ?,
           image = ?
       WHERE id = ? AND seller_id = ?`,
      [
        categoryRows[0].id,
        makeSlug(details.title),
        details.title,
        details.tagline || null,
        details.summary,
        details.description,
        imageUrl,
        serviceId,
        user.id,
      ]
    );

    // Update existing package rows without deleting their IDs.
    for (const name of expectedNames) {
      const item = packages.find((entry) => entry.name === name)!;

      const oldPrice =
        item.oldPrice === "" || item.oldPrice == null
          ? null
          : Number(item.oldPrice);

      const [tierRows] = await connection.execute<
        (RowDataPacket & { id: number })[]
      >(
        `SELECT id
         FROM service_tiers
         WHERE service_id = ? AND name = ?
         LIMIT 1`,
        [serviceId, name]
      );

      const featuresJson = JSON.stringify(
        item.features.map((feature) => feature.trim())
      );

      if (tierRows[0]) {
        await connection.execute(
          `UPDATE service_tiers
           SET price = ?,
               old_price = ?,
               currency = ?,
               delivery = ?,
               features = ?
           WHERE id = ? AND service_id = ?`,
          [
            Number(item.price),
            oldPrice,
            details.currency,
            item.delivery.trim(),
            featuresJson,
            tierRows[0].id,
            serviceId,
          ]
        );
      } else {
        await connection.execute(
          `INSERT INTO service_tiers
            (service_id, name, price, old_price, currency, delivery, features)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            serviceId,
            name,
            Number(item.price),
            oldPrice,
            details.currency,
            item.delivery.trim(),
            JSON.stringify(item.features.map((feature) => feature.trim())),
          ]
        );
      }
    }

    await connection.commit();
    updateCompleted = true;

    if (newImageUrl && existing.image) {
      await removeServiceImage(existing.image);
    }

    return NextResponse.json({
      success: true,
      message: "Service updated successfully. No new admin approval is required.",
    });
  } catch (error) {
    if (connection) {
      await connection.rollback().catch(() => undefined);
    }

    if (!updateCompleted && newImagePath) {
      await unlink(newImagePath).catch(() => undefined);
    }

    console.error("Service update error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to update service.",
      },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}

// DELETE SELLER SERVICE
export async function DELETE(request: NextRequest) {
  let connection: PoolConnection | null = null;

  try {
    const { user, response } = await sellerCheck();

    if (response) return response;

    if (!user) {
      return NextResponse.json(
        { error: "Please log in." },
        { status: 401 }
      );
    }

    const serviceId = Number(
      new URL(request.url).searchParams.get("id")
    );

    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      return NextResponse.json(
        { error: "Invalid service ID." },
        { status: 400 }
      );
    }

    connection = await db().getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.execute<ExistingService[]>(
      `SELECT id, image
       FROM services
       WHERE id = ? AND seller_id = ?
       LIMIT 1`,
      [serviceId, user.id]
    );

    const service = rows[0];

    if (!service) {
      await connection.rollback();

      return NextResponse.json(
        { error: "Service not found or you do not own it." },
        { status: 404 }
      );
    }

    // Delete the service packages first.
    await connection.execute(
      "DELETE FROM service_tiers WHERE service_id = ?",
      [serviceId]
    );

    // Then delete the service.
    await connection.execute(
      "DELETE FROM services WHERE id = ? AND seller_id = ?",
      [serviceId, user.id]
    );

    await connection.commit();

    // Remove the image after the database transaction succeeds.
    await removeServiceImage(service.image);

    return NextResponse.json({
      success: true,
      message: "Service deleted successfully.",
    });
  } catch (error) {
    if (connection) {
      await connection.rollback().catch(() => undefined);
    }

    console.error("Delete seller service error:", error);

    return NextResponse.json(
      { error: "Unable to delete service." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}