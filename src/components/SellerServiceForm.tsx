
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";

type PackageName = "Basic" | "Standard" | "Premium";

type ServicePackage = {
  price: string;
  oldPrice: string;
  delivery: string;
  features: string;
};

const initialPackages: Record<PackageName, ServicePackage> = {
  Basic: {
    price: "149",
    oldPrice: "",
    delivery: "5 days",
    features: "3 screen designs\nResponsive layout\nBasic support",
  },
  Standard: {
    price: "399",
    oldPrice: "",
    delivery: "10 days",
    features:
      "10 screen designs\nInteractive prototype\nPriority support",
  },
  Premium: {
    price: "899",
    oldPrice: "",
    delivery: "21 days",
    features:
      "25 screen designs\nComplete design system\nDedicated support",
  },
};

const packageNames: PackageName[] = ["Basic", "Standard", "Premium"];

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_WIDTH = 3125;
const IMAGE_HEIGHT = 2084;

// Convert the selected image to exactly 3125 x 2084 JPEG.
async function resizeServiceImage(file: File): Promise<File> {
  const imageUrl = URL.createObjectURL(file);

  try {
    const image = new window.Image();

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error("Could not load the selected image."));
      image.src = imageUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = IMAGE_WIDTH;
    canvas.height = IMAGE_HEIGHT;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Could not process the image.");
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    // Crop to fill the target dimensions without stretching.
    const scale = Math.max(
      IMAGE_WIDTH / image.width,
      IMAGE_HEIGHT / image.height
    );

    const width = image.width * scale;
    const height = image.height * scale;

    const x = (IMAGE_WIDTH - width) / 2;
    const y = (IMAGE_HEIGHT - height) / 2;

    context.drawImage(image, x, y, width, height);

    // Compress the JPEG so the uploaded image stays under 5 MB.
    let blob: Blob | null = null;

    for (const quality of [0.92, 0.88, 0.84, 0.8, 0.75, 0.7, 0.65]) {
      blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(
          (result) => resolve(result),
          "image/jpeg",
          quality
        );
      });

      if (blob && blob.size <= MAX_IMAGE_SIZE) {
        break;
      }
    }

    if (!blob || blob.size > MAX_IMAGE_SIZE) {
      throw new Error(
        "The resized image is still larger than 5 MB. Please choose another image."
      );
    }

    return new File([blob], "service-image.jpg", {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export default function SellerServiceForm() {
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [category, setCategory] = useState("graphics");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("USD");

  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [imageProcessing, setImageProcessing] = useState(false);

  const [packages, setPackages] = useState(initialPackages);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!image) {
      setImagePreview("");
      return;
    }

    const url = URL.createObjectURL(image);
    setImagePreview(url);

    return () => URL.revokeObjectURL(url);
  }, [image]);

  function updatePackage(
    name: PackageName,
    field: keyof ServicePackage,
    value: string
  ) {
    setPackages((previous) => ({
      ...previous,
      [name]: {
        ...previous[name],
        [field]: value,
      },
    }));
  }

  async function handleImage(file: File | null) {
    setMessage("");

    if (!file) {
      setImage(null);
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage("Only JPG, PNG and WebP images are allowed.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setMessage("Original image must be smaller than 5 MB.");
      return;
    }

    setImageProcessing(true);
    setImage(null);

    try {
      const resizedImage = await resizeServiceImage(file);

      setImage(resizedImage);
      setMessage(
        "Image resized successfully to 3125 × 2084 pixels."
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not resize the image."
      );
    } finally {
      setImageProcessing(false);
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (imageProcessing) {
      setMessage("Please wait until image resizing is complete.");
      return;
    }

    if (!image) {
      setMessage("Please select a service cover image.");
      return;
    }

    if (
      title.trim().length < 4 ||
      summary.trim().length < 15 ||
      description.trim().length < 20
    ) {
      setMessage("Please complete the required service details.");
      return;
    }

    for (const name of packageNames) {
      const item = packages[name];
      const price = Number(item.price);
      const oldPrice = item.oldPrice ? Number(item.oldPrice) : null;

      if (!Number.isFinite(price) || price < 0.5 || price > 10000) {
        setMessage(`Enter a valid price for ${name}.`);
        return;
      }

      if (
        oldPrice !== null &&
        (!Number.isFinite(oldPrice) ||
          oldPrice <= price ||
          oldPrice > 10000)
      ) {
        setMessage(`Old price for ${name} must be greater than its price.`);
        return;
      }

      if (!item.delivery.trim() || !item.features.trim()) {
        setMessage(`Complete all fields for the ${name} package.`);
        return;
      }
    }

    setBusy(true);

    try {
      const formData = new FormData();

      formData.append("title", title.trim());
      formData.append("tagline", tagline.trim());
      formData.append("category", category);
      formData.append("summary", summary.trim());
      formData.append("description", description.trim());
      formData.append("currency", currency);

      // This is the resized JPEG, not the original selected file.
      formData.append("image", image, "service-image.jpg");

      formData.append(
        "packages",
        JSON.stringify(
          packageNames.map((name) => ({
            name,
            price: packages[name].price,
            oldPrice: packages[name].oldPrice,
            delivery: packages[name].delivery.trim(),
            features: packages[name].features
              .split("\n")
              .map((feature) => feature.trim())
              .filter(Boolean),
          }))
        )
      );

      const response = await fetch("/api/seller/services", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not submit service.");
      }

      setMessage(
        "Service submitted successfully! Waiting for admin approval."
      );

      setTitle("");
      setTagline("");
      setCategory("graphics");
      setSummary("");
      setDescription("");
      setCurrency("USD");
      setImage(null);
      setPackages(initialPackages);

      const input = document.getElementById(
        "service-image"
      ) as HTMLInputElement | null;

      if (input) input.value = "";
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel service-upload-form" onSubmit={submit}>
      <h3>Upload a Service</h3>

      <p>
        Add your service details, cover image and three pricing packages.
        Your service will be reviewed by an admin before publication.
      </p>

      <div className="field">
        <label htmlFor="service-title">Service Title *</label>
        <input
          id="service-title"
          className="input"
          required
          minLength={4}
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Professional UI/UX Website & Mobile App Design"
        />
      </div>

      <div className="field">
        <label htmlFor="service-tagline">Tagline</label>
        <input
          id="service-tagline"
          className="input"
          maxLength={255}
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="Creative, Modern and User-Friendly Designs"
        />
      </div>

      <div className="row-2">
        <div className="field">
          <label htmlFor="service-category">Category *</label>
          <select
            id="service-category"
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="graphics">Graphics & UI Kits</option>
            <option value="ai-prompts">AI Prompts</option>
            <option value="templates">Templates</option>
            <option value="software">Software</option>
            <option value="programming-courses">Programming Courses</option>
            <option value="ebooks">Ebooks</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="service-currency">Currency *</label>
          <select
            id="service-currency"
            className="input"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            <option value="USD">USD</option>
            <option value="LKR">LKR</option>
            <option value="INR">INR</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="service-summary">Short Summary *</label>
        <textarea
          id="service-summary"
          className="input"
          rows={3}
          required
          minLength={15}
          maxLength={255}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="I create modern and professional UI/UX designs for websites and mobile applications..."
        />
      </div>

      <div className="field">
        <label htmlFor="service-description">Full Description *</label>
        <textarea
          id="service-description"
          className="input"
          rows={5}
          required
          minLength={20}
          maxLength={10000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Explain what your service includes and what the buyer receives..."
        />
      </div>

      <div className="field">
        <label htmlFor="service-image">Service Cover Image *</label>

        <input
          id="service-image"
          className="input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
          disabled={imageProcessing || busy}
          onChange={(e) => handleImage(e.target.files?.[0] ?? null)}
        />

        {imageProcessing && (
          <p className="muted">
            Resizing image to 3125 × 2084 pixels...
          </p>
        )}

        {imagePreview && (
          <div className="upload-preview service-image-preview">
            <Image
              src={imagePreview}
              alt="Resized service cover preview"
              width={640}
              height={427}
              unoptimized
            />
            <span>Service cover — 3125 × 2084 px</span>
          </div>
        )}
      </div>

      <p className="muted">
        Required image size: 3125 × 2084 pixels.
        JPG, PNG or WebP accepted. The image is automatically cropped
        and converted to JPEG. Maximum uploaded size: 5 MB.
      </p>

      <div className="service-package-heading">
        <h3>Service Packages</h3>
        <p>
          Set different prices, delivery times and features for each package.
        </p>
      </div>

      {packageNames.map((name) => (
        <div className="service-package-card" key={name}>
          <h3>{name} Package</h3>

          <div className="row-2">
            <div className="field">
              <label>{`Current Price (${currency}) *`}</label>
              <input
                className="input"
                type="number"
                min="0.5"
                max="10000"
                step="0.01"
                required
                value={packages[name].price}
                onChange={(e) =>
                  updatePackage(name, "price", e.target.value)
                }
              />
            </div>

            <div className="field">
              <label>{`Old Price (${currency})`}</label>
              <input
                className="input"
                type="number"
                min="0.5"
                max="10000"
                step="0.01"
                value={packages[name].oldPrice}
                onChange={(e) =>
                  updatePackage(name, "oldPrice", e.target.value)
                }
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="field">
            <label>Delivery Time *</label>
            <input
              className="input"
              required
              maxLength={80}
              value={packages[name].delivery}
              onChange={(e) =>
                updatePackage(name, "delivery", e.target.value)
              }
              placeholder="e.g. 5 days"
            />
          </div>

          <div className="field">
            <label>Package Features *</label>
            <textarea
              className="input"
              rows={4}
              required
              value={packages[name].features}
              onChange={(e) =>
                updatePackage(name, "features", e.target.value)
              }
              placeholder="Enter one feature per line"
            />
            <p className="muted">Enter one feature on each line.</p>
          </div>
        </div>
      ))}

      {message && (
        <p
          className={
            message.includes("successfully")
              ? "form-success"
              : "form-error"
          }
          role="status"
        >
          {message}
        </p>
      )}

      <button
        type="submit"
        className="btn btn-primary"
        disabled={busy || imageProcessing}
      >
        {imageProcessing
          ? "Resizing Image..."
          : busy
            ? "Uploading..."
            : "Submit Service for Approval"}
      </button>
    </form>
  );
}
