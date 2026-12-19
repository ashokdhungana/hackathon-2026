"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Crosshair, ImagePlus, Trash2 } from "lucide-react";
import { WASTE_CATEGORIES } from "@/lib/constants";
import { getCategoryLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type {
  AIClassificationResult,
  CategorySource,
  WasteCategory,
} from "@/lib/types";
import {
  isValidPokharaCoordinate,
  validateImageFile,
  validateReportInput,
} from "@/lib/validation";
import { DynamicMap } from "./DynamicMap";

interface ReportFormProps {
  userId: string;
  isConfigured: boolean;
}

export function ReportForm({ userId, isConfigured }: ReportFormProps) {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<WasteCategory | "">("");
  const [locationDescription, setLocationDescription] = useState("");

  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const [aiResult, setAiResult] = useState<AIClassificationResult | null>(null);
  const [classifying, setClassifying] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectMapLocation = useCallback((lat: number, lng: number) => {
    setLatitude(lat);
    setLongitude(lng);
    setGpsAccuracy(null);
    setGpsStatus(
      isValidPokharaCoordinate(lat, lng)
        ? `Manual pin selected (${lat.toFixed(5)}, ${lng.toFixed(5)}).`
        : "Selected pin is outside Pokhara Metropolitan City bounds."
    );
  }, []);

  function handleCaptureGps() {
    if (!("geolocation" in navigator)) {
      setGpsStatus(
        "Geolocation is not supported in this browser. Place a pin manually on the map."
      );
      return;
    }

    setLocating(true);
    setGpsStatus("Requesting GPS coordinates...");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const acc = Math.round(position.coords.accuracy);
        setLocating(false);

        if (!isValidPokharaCoordinate(lat, lng)) {
          setLatitude(lat);
          setLongitude(lng);
          setGpsAccuracy(acc);
          setGpsStatus(
            `GPS coordinates (${lat.toFixed(5)}, ${lng.toFixed(
              5
            )}) are outside Pokhara Metropolitan City. Please select a location inside Pokhara.`
          );
          return;
        }

        setLatitude(lat);
        setLongitude(lng);
        setGpsAccuracy(acc);
        setGpsStatus(`GPS location captured (accuracy ~${acc} m).`);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus(
            "Location permission denied. Please click on the Pokhara map to set the location manually."
          );
        } else if (err.code === err.TIMEOUT) {
          setGpsStatus(
            "GPS request timed out. Please try again or pick a location manually on the map."
          );
        } else {
          setGpsStatus(
            "Unable to determine GPS position. Please select the location manually on the map."
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  async function runClassification(file: File) {
    setClassifying(true);
    setAiResult(null);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetch("/api/classify", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as AIClassificationResult;
      setAiResult(data);
      if (data.available && data.category && !category) {
        setCategory(data.category);
      }
    } catch {
      setAiResult({
        available: false,
        reason:
          "Could not reach classification service. Please select the category manually.",
      });
    } finally {
      setClassifying(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const err = validateImageFile({ type: file.type, size: file.size });
    if (err) {
      setFieldErrors((prev) => ({ ...prev, image: err }));
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.image;
      return next;
    });
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    void runClassification(file);
  }

  function handleRemoveImage() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(null);
    setPreviewUrl(null);
    setAiResult(null);
    setUploadProgress(0);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    const errors = validateReportInput({
      title,
      description,
      category,
      latitude,
      longitude,
      locationDescription,
      hasImage: Boolean(imageFile),
    });

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    if (!isConfigured) {
      setSubmitError(
        "Supabase is not configured. Configure .env.local to submit reports."
      );
      return;
    }

    if (!imageFile || latitude === null || longitude === null || !category) {
      return;
    }

    setSubmitting(true);
    setUploadProgress(20);

    try {
      const supabase = createClient();
      const ext =
        imageFile.type === "image/png"
          ? "png"
          : imageFile.type === "image/webp"
          ? "webp"
          : "jpg";
      const filePath = `${userId}/${crypto.randomUUID()}.${ext}`;

      setUploadProgress(45);
      const { error: uploadError } = await supabase.storage
        .from("report-images")
        .upload(filePath, imageFile, {
          contentType: imageFile.type,
          upsert: false,
        });

      if (uploadError) {
        setSubmitError(`Image upload failed: ${uploadError.message}`);
        setUploadProgress(0);
        return;
      }

      setUploadProgress(80);

      let categorySource: CategorySource = "manual";
      if (aiResult?.available && aiResult.category) {
        categorySource =
          aiResult.category === category ? "ai_accepted" : "ai_corrected";
      }

      const { data: inserted, error: insertError } = await supabase
        .from("reports")
        .insert({
          user_id: userId,
          title: title.trim(),
          description: description.trim(),
          image_path: filePath,
          category,
          ai_suggested_category: aiResult?.available
            ? aiResult.category ?? null
            : null,
          ai_confidence: aiResult?.available
            ? aiResult.confidence ?? null
            : null,
          category_source: categorySource,
          latitude,
          longitude,
          location_description: locationDescription.trim(),
          status: "pending",
        })
        .select("id")
        .single();

      if (insertError || !inserted) {
        // Clean up uploaded photo if DB insert fails
        await supabase.storage.from("report-images").remove([filePath]);
        setSubmitError(
          insertError?.message ?? "Failed to save waste report."
        );
        setUploadProgress(0);
        return;
      }

      setUploadProgress(100);
      router.push(`/reports/${inserted.id}?submitted=1`);
      router.refresh();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit report."
      );
      setUploadProgress(0);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      {submitError && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded border border-error/40 bg-error/5 p-4 text-sm text-error"
        >
          {submitError}
        </div>
      )}

      {/* Section 1: Photograph & Category */}
      <section className="rounded border border-border bg-surface p-5 sm:p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          1. Waste Photograph &amp; Category
        </h2>
        <p className="mt-1 text-sm text-muted">
          Upload a clear photo (JPEG, PNG, or WebP, max 5 MB). Photos are stored
          privately for review by you and platform administrators.
        </p>

        <div className="mt-4 space-y-4">
          {!previewUrl ? (
            <label
              htmlFor="report-image"
              className="flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded border border-dashed border-border bg-page p-6 text-center hover:border-accent"
            >
              <ImagePlus className="h-7 w-7 text-muted" />
              <span className="mt-2 text-sm font-medium text-ink">
                Choose photograph to upload
              </span>
              <span className="mt-1 text-xs text-muted">
                JPEG, PNG, or WebP up to 5 MB
              </span>
              <input
                id="report-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          ) : (
            <div className="space-y-3">
              <div className="overflow-hidden rounded border border-border bg-page">
                <img
                  src={previewUrl}
                  alt="Selected waste photograph preview"
                  className="max-h-72 w-full object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label
                  htmlFor="report-image-replace"
                  className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-page"
                >
                  Replace photo
                  <input
                    id="report-image-replace"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded border border-error/40 bg-surface px-4 text-sm font-medium text-error hover:bg-error/5"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Remove photo</span>
                </button>
              </div>
            </div>
          )}

          {fieldErrors.image && (
            <p className="text-xs text-error">{fieldErrors.image}</p>
          )}

          {classifying && (
            <p className="text-xs text-muted" aria-live="polite">
              Checking optional image classification...
            </p>
          )}

          {aiResult && !classifying && (
            <div
              aria-live="polite"
              className="rounded border border-border bg-page p-3 text-xs text-ink"
            >
              {aiResult.available && aiResult.category ? (
                <p>
                  Suggested category:{" "}
                  <strong>{getCategoryLabel(aiResult.category)}</strong>
                  {typeof aiResult.confidence === "number" &&
                    ` (${Math.round(aiResult.confidence * 100)}% confidence)`}
                  . Please verify or change the selection below.
                </p>
              ) : (
                <p className="text-muted">{aiResult.reason}</p>
              )}
            </div>
          )}

          <div>
            <span className="block text-sm font-medium text-ink">
              Waste category
            </span>
            <div className="mt-2 grid gap-2 sm:grid-cols-3 md:grid-cols-5">
              {WASTE_CATEGORIES.map((item) => (
                <label
                  key={item.value}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded border px-3 text-sm ${
                    category === item.value
                      ? "border-accent bg-accent/10 font-medium text-ink"
                      : "border-border bg-surface text-ink hover:bg-page"
                  }`}
                >
                  <input
                    type="radio"
                    name="category"
                    value={item.value}
                    checked={category === item.value}
                    onChange={() => setCategory(item.value)}
                    className="accent-[#426B4B]"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
            {fieldErrors.category && (
              <p className="mt-1 text-xs text-error">{fieldErrors.category}</p>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Report Details */}
      <section className="rounded border border-border bg-surface p-5 sm:p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          2. Report Details
        </h2>
        <div className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="report-title"
              className="block text-sm font-medium text-ink"
            >
              Report title
            </label>
            <input
              id="report-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Plastic waste pile near Lakeside road"
              className="mt-1.5 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-error">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="report-description"
              className="block text-sm font-medium text-ink"
            >
              Description
            </label>
            <textarea
              id="report-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the type and approximate volume of waste observed..."
              className="mt-1.5 block w-full rounded border border-border bg-surface p-3 text-sm text-ink"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-error">
                {fieldErrors.description}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Section 3: Location inside Pokhara */}
      <section className="rounded border border-border bg-surface p-5 sm:p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          3. Location in Pokhara Metropolitan City
        </h2>
        <p className="mt-1 text-sm text-muted">
          Use GPS or click directly on the map to pin the exact waste location.
          Reports outside Pokhara bounds cannot be submitted.
        </p>

        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCaptureGps}
              disabled={locating}
              className="inline-flex min-h-[44px] items-center gap-2 rounded border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-page disabled:opacity-60"
            >
              <Crosshair className="h-4 w-4 text-accent" />
              <span>{locating ? "Capturing GPS..." : "Use Current GPS"}</span>
            </button>
            {latitude !== null && longitude !== null && (
              <span className="font-mono text-xs text-muted">
                {latitude.toFixed(6)}, {longitude.toFixed(6)}
                {gpsAccuracy !== null ? ` (±${gpsAccuracy}m)` : ""}
              </span>
            )}
          </div>

          {gpsStatus && (
            <p className="text-xs text-muted" aria-live="polite">
              {gpsStatus}
            </p>
          )}

          <DynamicMap
            mode="pick"
            selectedLat={latitude}
            selectedLng={longitude}
            onSelectLocation={handleSelectMapLocation}
            heightClassName="h-[340px]"
          />

          {fieldErrors.location && (
            <p className="text-xs text-error">{fieldErrors.location}</p>
          )}

          <div>
            <label
              htmlFor="location-description"
              className="block text-sm font-medium text-ink"
            >
              Location description / landmark
            </label>
            <input
              id="location-description"
              type="text"
              value={locationDescription}
              onChange={(e) => setLocationDescription(e.target.value)}
              placeholder="e.g., Ward 6, near Hallan Chowk bus stop"
              className="mt-1.5 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
            />
            {fieldErrors.locationDescription && (
              <p className="mt-1 text-xs text-error">
                {fieldErrors.locationDescription}
              </p>
            )}
          </div>
        </div>
      </section>

      {submitting && uploadProgress > 0 && (
        <div className="rounded border border-border bg-surface p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Uploading photograph and saving report...</span>
            <span className="font-mono">{uploadProgress}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded bg-page">
            <div
              className="h-full bg-accent transition-all"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[44px] items-center rounded bg-accent px-6 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
        >
          {submitting ? "Submitting Report..." : "Submit Waste Report"}
        </button>
      </div>
    </form>
  );
}
