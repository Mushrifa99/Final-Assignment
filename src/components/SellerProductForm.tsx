
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";

export default function SellerProductForm() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("10");
  const [category, setCategory] = useState("ai-prompts");
  const [type, setType] = useState("ai");
  const [currency, setCurrency] = useState("USD");

  const [frontImage, setFrontImage] = useState<File | null>(null);
  const [backImage, setBackImage] = useState<File | null>(null);

  const [frontPreview, setFrontPreview] = useState("");
  const [backPreview, setBackPreview] = useState("");

  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!frontImage) {
      setFrontPreview("");
      return;
    }

    const url = URL.createObjectURL(frontImage);
    setFrontPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [frontImage]);

  useEffect(() => {
    if (!backImage) {
      setBackPreview("");
      return;
    }

    const url = URL.createObjectURL(backImage);
    setBackPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [backImage]);

  function validateImage(file: File | null) {
    if (!file) return "Please select both front and back images.";

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return "Only JPG, PNG and WebP images are allowed.";
    }

    if (file.size > 5 * 1024 * 1024) {
      return "Each image must be smaller than 5 MB.";
    }

    return "";
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    const frontError = validateImage(frontImage);
    const backError = validateImage(backImage);

    if (frontError || backError) {
      setMessage(frontError || backError);
      return;
    }

    setBusy(true);

    try {
      const formData = new FormData();

      formData.append("title", title.trim());
      formData.append("description", description.trim());
      formData.append("price", price);
      formData.append("category", category);
      formData.append("type", type);
      formData.append("currency", currency);

      formData.append("frontImage", frontImage!);
      formData.append("backImage", backImage!);

      const response = await fetch("/api/seller/products", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not submit product.");
      }

      setMessage(
        "Product submitted successfully! Waiting for admin approval."
      );

      setTitle("");
      setDescription("");
      setPrice("10");
      setCategory("ai-prompts");
      setType("ai");
      setCurrency("USD");
      setFrontImage(null);
      setBackImage(null);

      const frontInput = document.getElementById(
        "listing-front-image"
      ) as HTMLInputElement | null;

      const backInput = document.getElementById(
        "listing-back-image"
      ) as HTMLInputElement | null;

      if (frontInput) frontInput.value = "";
      if (backInput) backInput.value = "";
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h3>Submit a digital product</h3>

      <p>
        Upload separate front and back images. Your product will be
        reviewed by an admin before publication.
      </p>

      <div className="field">
        <label htmlFor="listing-title">Product title</label>
        <input
          id="listing-title"
          className="input"
          required
          minLength={4}
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="listing-description">Description</label>
        <textarea
          id="listing-description"
          className="input"
          rows={4}
          required
          minLength={20}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="row-2">
        <div className="field">
          <label htmlFor="listing-type">Product type</label>
          <select
            id="listing-type"
            className="input"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="ebook">Ebook / PDF</option>
            <option value="ai">AI prompt pack</option>
            <option value="template">Template</option>
            <option value="software">Software / code</option>
            <option value="course">Course</option>
            <option value="design">Design resource</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="listing-category">Category</label>
          <select
            id="listing-category"
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="ebooks">Ebooks</option>
            <option value="ai-prompts">AI Prompts</option>
            <option value="templates">Templates</option>
            <option value="software">Software</option>
            <option value="graphics">Graphics & UI Kits</option>
            <option value="programming-courses">
              Programming Courses
            </option>
          </select>
        </div>
      </div>

      <div className="product-image-upload">
        <div className="field">
          <label htmlFor="listing-front-image">
            Front product image
          </label>

          <input
            id="listing-front-image"
            className="input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            onChange={(e) =>
              setFrontImage(e.target.files?.[0] ?? null)
            }
          />

          {frontPreview && (
            <div className="upload-preview">
              <Image src={frontPreview} alt="Front image preview" width={100} height={100} />
              <span>Front image</span>
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="listing-back-image">
            Back product image
          </label>

          <input
            id="listing-back-image"
            className="input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            onChange={(e) =>
              setBackImage(e.target.files?.[0] ?? null)
            }
          />

          {backPreview && (
            <div className="upload-preview">
              <Image src={backPreview} alt="Back image preview" width={100} height={100} />
              <span>Back image</span>
            </div>
          )}
        </div>
      </div>

      <p className="muted">
        Recommended image ratio: 3:4 (900 × 1200 pixels).
        JPG, PNG or WebP. Maximum 5 MB per image.
      </p>

      <div className="row-2">
        <div className="field">
          <label htmlFor="listing-currency">Currency</label>
          <select
            id="listing-currency"
            className="input"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            <option>USD</option>
            <option>LKR</option>
            <option>INR</option>
            <option>EUR</option>
            <option>GBP</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="listing-price">
            Price ({currency})
          </label>
          <input
            id="listing-price"
            className="input"
            type="number"
            min="0.5"
            max="10000"
            step="0.01"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>
      </div>

      {message && (
        <p className="form-success" role="status">
          {message}
        </p>
      )}

      <button className="btn btn-primary" disabled={busy}>
        {busy ? "Uploading..." : "Submit for approval"}
      </button>
    </form>
  );
}
