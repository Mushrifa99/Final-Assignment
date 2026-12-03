
"use client";
import Image from "next/image";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";

interface SellerProduct {
  id: number;
  slug: string;
  title: string;
  description: string;
  type: string;
  price: number | string;
  old_price: number | string | null;
  currency: string;
  status: string;
  front_image: string | null;
  back_image: string | null;
  category: string;
}

const categories = [
  "ebooks",
  "ai-prompts",
  "templates",
  "software",
  "graphics",
  "programming-courses",
];

const currencies = ["USD", "LKR", "INR", "EUR", "GBP"];

const productTypes = [
  "ebook",
  "ai",
  "template",
  "software",
  "course",
  "design",
];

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

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Only JPG, PNG and WEBP images are allowed.");
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Each image must be smaller than 5 MB.");
  }
}

export default function SellerProductsManager() {
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [editing, setEditing] = useState<SellerProduct | null>(null);

  const [frontImage, setFrontImage] = useState<File | null>(null);
  const [backImage, setBackImage] = useState<File | null>(null);

  const [frontPreview, setFrontPreview] = useState("");
  const [backPreview, setBackPreview] = useState("");

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<
    "success" | "error" | ""
  >("");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // LOAD PRODUCTS
  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);

      const response = await fetch("/api/seller/products", {
        method: "GET",
        cache: "no-store",
      });

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Could not load products.");
      }

      setProducts(data.products || []);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not load products."
      );
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  // FRONT IMAGE PREVIEW
  useEffect(() => {
    if (!frontImage) {
      setFrontPreview("");
      return;
    }

    const url = URL.createObjectURL(frontImage);
    setFrontPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [frontImage]);

  // BACK IMAGE PREVIEW
  useEffect(() => {
    if (!backImage) {
      setBackPreview("");
      return;
    }

    const url = URL.createObjectURL(backImage);
    setBackPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [backImage]);

  // START EDITING
  function startEditing(product: SellerProduct) {
    setEditing({ ...product });
    setFrontImage(null);
    setBackImage(null);
    setMessage("");
    setMessageType("");
  }

  // CANCEL EDITING
  function cancelEditing() {
    setEditing(null);
    setFrontImage(null);
    setBackImage(null);
    setMessage("");
    setMessageType("");
  }

  // SAVE PRODUCT AND UPLOAD IMAGES
  async function saveProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!editing || busy) return;

    setBusy(true);
    setMessage("");
    setMessageType("");

    try {
      validateImage(frontImage);
      validateImage(backImage);

      const price = Number(editing.price);

      if (!Number.isFinite(price) || price < 0.5 || price > 10000) {
        throw new Error("Enter a valid product price.");
      }

      const formData = new FormData();

      formData.append("productId", String(editing.id));
      formData.append("title", editing.title.trim());
      formData.append("description", editing.description.trim());
      formData.append("price", String(price));
      formData.append("category", editing.category);
      formData.append("type", editing.type);
      formData.append("currency", editing.currency);

      if (frontImage) {
        formData.append("frontImage", frontImage);
      }

      if (backImage) {
        formData.append("backImage", backImage);
      }

      const response = await fetch("/api/seller/products", {
        method: "PATCH",
        body: formData,
      });

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Could not update product.");
      }

      setMessage(data.message || "Product updated successfully!");
      setMessageType("success");

      setEditing(null);
      setFrontImage(null);
      setBackImage(null);

      await loadProducts();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Product update failed."
      );
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  }

  // DELETE PRODUCT
  async function deleteProduct(product: SellerProduct) {
    if (busy) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.title}"?`
    );

    if (!confirmed) return;

    setBusy(true);
    setMessage("");
    setMessageType("");

    try {
      const response = await fetch(
        `/api/seller/products?id=${product.id}`,
        { method: "DELETE" }
      );

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Could not delete product.");
      }

      if (editing?.id === product.id) {
        cancelEditing();
      }

      setMessage(data.message || "Product deleted successfully!");
      setMessageType("success");

      await loadProducts();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Product deletion failed."
      );
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h3>Manage My Products</h3>

      <p className="muted">
        Edit product details, prices and images, or delete your listings.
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
        <p>Loading your products...</p>
      ) : products.length === 0 ? (
        <p>You have not uploaded any products yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Price</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <strong>{product.title}</strong>
                  </td>

                  <td>
                    {product.currency}{" "}
                    {Number(product.price).toFixed(2)}
                  </td>

                  <td>
                    <span className="product-status">
                      {product.status}
                    </span>
                  </td>

                  <td>
                    <div className="seller-product-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busy}
                        onClick={() => startEditing(product)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="btn"
                        disabled={busy}
                        onClick={() => deleteProduct(product)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <form
          className="seller-edit-form"
          onSubmit={saveProduct}
        >
          <h3>Edit Product</h3>

          <div className="field">
            <label htmlFor="edit-product-title">Product title</label>
            <input
              id="edit-product-title"
              className="input"
              type="text"
              required
              minLength={4}
              maxLength={200}
              value={editing.title}
              onChange={(e) =>
                setEditing({ ...editing, title: e.target.value })
              }
            />
          </div>

          <div className="field">
            <label htmlFor="edit-product-description">Description</label>
            <textarea
              id="edit-product-description"
              className="input"
              required
              minLength={20}
              maxLength={10000}
              rows={5}
              value={editing.description}
              onChange={(e) =>
                setEditing({ ...editing, description: e.target.value })
              }
            />
          </div>

          <div className="row-2">
            <div className="field">
              <label htmlFor="edit-product-price">Price</label>
              <input
                id="edit-product-price"
                className="input"
                type="number"
                min="0.5"
                max="10000"
                step="0.01"
                required
                value={editing.price}
                onChange={(e) =>
                  setEditing({ ...editing, price: e.target.value })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="edit-product-currency">Currency</label>
              <select
                id="edit-product-currency"
                className="input"
                value={editing.currency}
                onChange={(e) =>
                  setEditing({ ...editing, currency: e.target.value })
                }
              >
                {currencies.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="row-2">
            <div className="field">
              <label htmlFor="edit-product-type">Product type</label>
              <select
                id="edit-product-type"
                className="input"
                value={editing.type}
                onChange={(e) =>
                  setEditing({ ...editing, type: e.target.value })
                }
              >
                {productTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="edit-product-category">Category</label>
              <select
                id="edit-product-category"
                className="input"
                value={editing.category}
                onChange={(e) =>
                  setEditing({ ...editing, category: e.target.value })
                }
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>

        {/* FRONT IMAGE */}
<div className="field">
  <label htmlFor="edit-front-image">Front Image</label>

  <div className="image-preview-box">
    {(frontPreview || editing.front_image) && (
      <Image
        src={frontPreview || editing.front_image || ""}
        alt="Front product preview"
        width={300}
        height={300}
        className="seller-edit-image"
      />
    )}

    {!frontPreview && !editing.front_image && (
      <span>No front image available</span>
    )}
  </div>

  <input
    id="edit-front-image"
    className="input"
    type="file"
    accept="image/jpeg,image/png,image/webp"
    onChange={(e) => setFrontImage(e.target.files?.[0] ?? null)}
  />

  <small className="muted">
    {frontImage
      ? `Selected: ${frontImage.name}`
      : "Choose a new image to replace the current one."}
  </small>
</div>

{/* BACK IMAGE */}
<div className="field">
  <label htmlFor="edit-back-image">Back Image</label>

  <div className="image-preview-box">
    {(backPreview || editing.back_image) && (
      <Image
        src={backPreview || editing.back_image || ""}
        alt="Back product preview"
        width={300}
        height={300}
        className="seller-edit-image"
      />
    )}

    {!backPreview && !editing.back_image && (
      <span>No back image available</span>
    )}
  </div>

  <input
    id="edit-back-image"
    className="input"
    type="file"
    accept="image/jpeg,image/png,image/webp"
    onChange={(e) => setBackImage(e.target.files?.[0] ?? null)}
  />

  <small className="muted">
    {backImage
      ? `Selected: ${backImage.name}`
      : "Choose a new image to replace the current one."}
  </small>
</div>
          <div className="seller-product-actions">
            <button
              className="btn btn-primary"
              disabled={busy}
              type="submit"
            >
              {busy ? "Uploading..." : "Save Changes"}
            </button>

            <button
              className="btn"
              type="button"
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
