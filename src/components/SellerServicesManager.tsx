
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type PackageName = "Basic" | "Standard" | "Premium";

type ServicePackage = {
  id?: number;
  name: PackageName;
  price: string | number;
  oldPrice: string | number | null;
  currency: string;
  delivery: string;
  features: string[];
};

type SellerService = {
  id: number;
  title: string;
  tagline: string | null;
  summary: string | null;
  description: string | null;
  image: string | null;
  status: string;
  category_slug?: string | null;
  packages: ServicePackage[];
};

const categories = [
  "ebooks",
  "ai-prompts",
  "templates",
  "software",
  "graphics",
  "programming-courses",
];

const currencies = ["USD", "LKR", "INR", "EUR", "GBP"];

const packageNames: PackageName[] = [
  "Basic",
  "Standard",
  "Premium",
];

const emptyPackages: ServicePackage[] = packageNames.map((name) => ({
  name,
  price: "",
  oldPrice: "",
  currency: "USD",
  delivery: "",
  features: [],
}));

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

async function readApiResponse(response: Response) {
  const text = await response.text();

  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error(
      `Invalid server response (HTTP ${response.status}). Check your terminal.`
    );
  }
}

function validateImage(file: File | null) {
  if (!file) return;

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Only JPG, PNG and WebP images are allowed.");
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Image must be smaller than 5 MB.");
  }
}

export default function SellerServicesManager() {
  const [services, setServices] = useState<SellerService[]>([]);
  const [editing, setEditing] = useState<SellerService | null>(null);

  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [category, setCategory] = useState("graphics");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [packages, setPackages] = useState<ServicePackage[]>(emptyPackages);
  const [image, setImage] = useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error" | "">("");

  const loadServices = useCallback(async () => {
    try {
      setLoading(true);

      const response = await fetch("/api/seller/services", {
        method: "GET",
        cache: "no-store",
      });

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Could not load services.");
      }

      setServices(data.services || []);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not load services."
      );
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  function startEditing(service: SellerService) {
    setEditing(service);

    setTitle(service.title);
    setTagline(service.tagline || "");
    setCategory(service.category_slug || "graphics");
    setSummary(service.summary || "");
    setDescription(service.description || "");
    setCurrency(service.packages[0]?.currency || "USD");
    setImage(null);

    setPackages(
      packageNames.map((name) => {
        const existing = service.packages.find(
          (item) => item.name === name
        );

        return existing
          ? {
              ...existing,
              oldPrice: existing.oldPrice ?? "",
              features: existing.features || [],
            }
          : {
              name,
              price: "",
              oldPrice: "",
              currency: "USD",
              delivery: "",
              features: [],
            };
      })
    );

    setMessage("");
    setMessageType("");
  }

  function cancelEditing() {
    setEditing(null);
    setImage(null);
    setPackages(emptyPackages);
    setMessage("");
    setMessageType("");
  }

  function updatePackage(
    index: number,
    field: keyof ServicePackage,
    value: string | number | string[]
  ) {
    setPackages((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  }

  async function saveService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editing || busy) return;

    setBusy(true);
    setMessage("");
    setMessageType("");

    try {
      validateImage(image);

      if (
        title.trim().length < 4 ||
        summary.trim().length < 15 ||
        description.trim().length < 20
      ) {
        throw new Error("Please complete all required service details.");
      }

      for (const item of packages) {
        const price = Number(item.price);

        if (!Number.isFinite(price) || price < 0.5 || price > 10000) {
          throw new Error(`Enter a valid price for ${item.name}.`);
        }

        if (
          item.oldPrice !== "" &&
          item.oldPrice !== null &&
          Number(item.oldPrice) <= price
        ) {
          throw new Error(
            `Old price for ${item.name} must be greater than its current price.`
          );
        }

        if (!item.delivery.trim() || item.features.length === 0) {
          throw new Error(`Complete all fields for the ${item.name} package.`);
        }
      }

      const formData = new FormData();

      formData.append("serviceId", String(editing.id));
      formData.append("title", title.trim());
      formData.append("tagline", tagline.trim());
      formData.append("category", category);
      formData.append("summary", summary.trim());
      formData.append("description", description.trim());
      formData.append("currency", currency);

      formData.append(
        "packages",
        JSON.stringify(
          packages.map((item) => ({
            name: item.name,
            price: item.price,
            oldPrice: item.oldPrice,
            delivery: item.delivery,
            features: item.features,
          }))
        )
      );

      if (image) {
        formData.append("image", image);
      }

      const response = await fetch("/api/seller/services", {
        method: "PATCH",
        body: formData,
      });

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Could not update service.");
      }

      setEditing(null);
      setImage(null);

      setMessage(data.message || "Service updated successfully!");
      setMessageType("success");

      await loadServices();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Service update failed."
      );
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  }

  async function deleteService(service: SellerService) {
    if (busy) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${service.title}"?`
    );

    if (!confirmed) return;

    setBusy(true);
    setMessage("");
    setMessageType("");

    try {
      const response = await fetch(
        `/api/seller/services?id=${service.id}`,
        { method: "DELETE" }
      );

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Could not delete service.");
      }

      if (editing?.id === service.id) {
        cancelEditing();
      }

      setMessage(data.message || "Service deleted successfully!");
      setMessageType("success");

      await loadServices();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Service deletion failed."
      );
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" style={{ marginTop: 30 }}>
      <h3>Manage My Services</h3>

      <p className="muted">
        Edit your service details, package prices and images, or delete your
        service listings.
      </p>

      {message && (
        <p
          className={messageType === "error" ? "form-error" : "form-success"}
          role="status"
        >
          {message}
        </p>
      )}

      {loading ? (
        <p>Loading your services...</p>
      ) : services.length === 0 ? (
        <p>You have not uploaded any services yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Starting Price</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {services.map((service) => {
                const prices = service.packages
                  .map((item) => Number(item.price))
                  .filter(Number.isFinite);

                const startingPrice =
                  prices.length > 0 ? Math.min(...prices) : 0;

                const serviceCurrency =
                  service.packages[0]?.currency || "USD";

                return (
                  <tr key={service.id}>
                    <td>
                      <strong>{service.title}</strong>
                    </td>

                    <td>
                      {serviceCurrency} {startingPrice.toFixed(2)}
                    </td>

                    <td>
                      <span className="product-status">
                        {service.status}
                      </span>
                    </td>

                    <td>
                      <div className="seller-product-actions">
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={busy}
                          onClick={() => startEditing(service)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="btn"
                          disabled={busy}
                          onClick={() => deleteService(service)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <form className="seller-edit-form" onSubmit={saveService}>
          <h3>Edit Service</h3>

          <p className="muted">
            Editing your service does not automatically change its current
            admin approval status.
          </p>

          <div className="field">
            <label htmlFor="edit-service-title">Service Title</label>
            <input
              id="edit-service-title"
              className="input"
              required
              minLength={4}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="edit-service-tagline">Tagline</label>
            <input
              id="edit-service-tagline"
              className="input"
              maxLength={255}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
          </div>

          <div className="row-2">
            <div className="field">
              <label htmlFor="edit-service-category">Category</label>
              <select
                id="edit-service-category"
                className="input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="edit-service-currency">Currency</label>
              <select
                id="edit-service-currency"
                className="input"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                {currencies.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="edit-service-summary">Short Summary</label>
            <textarea
              id="edit-service-summary"
              className="input"
              required
              minLength={15}
              maxLength={255}
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="edit-service-description">Description</label>
            <textarea
              id="edit-service-description"
              className="input"
              required
              minLength={20}
              maxLength={10000}
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="edit-service-image">
              Replace Service Cover Image (optional)
            </label>

            <input
              id="edit-service-image"
              className="input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) =>
                setImage(e.target.files?.[0] ?? null)
              }
            />

            <p className="muted">
              {image
                ? `Selected: ${image.name}`
                : "Choose a new image only if you want to replace the current cover image."}
            </p>
          </div>

          <h3>Service Packages</h3>

          {packages.map((item, index) => (
            <div className="service-package-card" key={item.name}>
              <h3>{item.name} Package</h3>

              <div className="row-2">
                <div className="field">
                  <label>Current Price</label>
                  <input
                    className="input"
                    type="number"
                    min="0.5"
                    max="10000"
                    step="0.01"
                    required
                    value={item.price}
                    onChange={(e) =>
                      updatePackage(index, "price", e.target.value)
                    }
                  />
                </div>

                <div className="field">
                  <label>Old Price (optional)</label>
                  <input
                    className="input"
                    type="number"
                    min="0.5"
                    max="10000"
                    step="0.01"
                    value={item.oldPrice ?? ""}
                    onChange={(e) =>
                      updatePackage(index, "oldPrice", e.target.value)
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Delivery Time</label>
                <input
                  className="input"
                  required
                  maxLength={80}
                  value={item.delivery}
                  onChange={(e) =>
                    updatePackage(index, "delivery", e.target.value)
                  }
                />
              </div>

              <div className="field">
                <label>Features (one per line)</label>
                <textarea
                  className="input"
                  rows={4}
                  required
                  value={item.features.join("\n")}
                  onChange={(e) =>
                    updatePackage(
                      index,
                      "features",
                      e.target.value
                        .split("\n")
                        .map((feature) => feature.trim())
                        .filter(Boolean)
                    )
                  }
                />
              </div>
            </div>
          ))}

          <div className="seller-product-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy}
            >
              {busy ? "Saving..." : "Save Changes"}
            </button>

            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={cancelEditing}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
