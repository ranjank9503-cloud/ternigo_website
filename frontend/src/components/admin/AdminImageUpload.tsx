"use client";

import { fetchAdminMediaPreview, uploadAdminMedia } from "@/lib/adminApi";
import { isStoredMediaKey, mediaSrc } from "@/lib/media";
import { useEffect, useRef, useState } from "react";

export const ADMIN_IMAGE_MAX_BYTES = 4 * 1024 * 1024;
export const ADMIN_IMAGE_UPLOAD_DISCLAIMER =
  "JPG, PNG, or WEBP · max 4 MB per image";

const MAX_UPLOAD_BYTES = ADMIN_IMAGE_MAX_BYTES;
const MAX_UPLOAD_LABEL = "4 MB";

type Props = {
  label?: string;
  segment: string;
  value?: string;
  onChange: (key: string) => void;
  onClear?: () => void;
  compact?: boolean;
};

export default function AdminImageUpload({
  label = "Image",
  segment,
  value = "",
  onChange,
  onClear,
  compact,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    setPreviewUrl(null);
    if (!value) {
      setPreviewLoading(false);
      return;
    }
    if (isStoredMediaKey(value)) {
      let cancelled = false;
      setPreviewLoading(true);
      fetchAdminMediaPreview(value)
        .then(({ url }) => {
          if (!cancelled) setPreviewUrl(url);
        })
        .catch(() => {
          if (!cancelled) setPreviewUrl(null);
        })
        .finally(() => {
          if (!cancelled) setPreviewLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }
    setPreviewLoading(false);
    setPreviewUrl(mediaSrc(value) || null);
  }, [value]);

  async function refreshSignedPreview() {
    if (!value || !isStoredMediaKey(value)) return;
    try {
      const { url } = await fetchAdminMediaPreview(value);
      setPreviewUrl(url);
    } catch {
      setPreviewUrl(null);
    }
  }

  async function onFile(file: File | null) {
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`Image must be ${MAX_UPLOAD_LABEL} or smaller.`);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setUploading(true);
    setError("");
    try {
      const { key, url } = await uploadAdminMedia(file, segment);
      onChange(key);
      setPreviewUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const display =
    previewUrl || (value && !isStoredMediaKey(value) ? mediaSrc(value) : "");

  return (
    <div className={compact ? "space-y-1" : "space-y-2"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`font-medium text-slate-700 ${compact ? "text-xs" : "text-sm"}`}>
          {label}
        </span>
        <div className="flex gap-2">
          {onClear && value ? (
            <button
              type="button"
              className="text-xs text-red-600"
              onClick={() => {
                onClear();
                setPreviewUrl(null);
              }}
            >
              Remove
            </button>
          ) : null}
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:border-sky-300 disabled:opacity-50"
          >
            {uploading ? "Uploading…" : display ? "Replace" : "Upload"}
          </button>
        </div>
      </div>
      <p className="text-[11px] leading-snug text-slate-400">{ADMIN_IMAGE_UPLOAD_DISCLAIMER}</p>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
      {previewLoading ? (
        <div
          className={`flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400 ${
            compact ? "h-20 max-w-xs" : "h-28 max-w-md"
          }`}
        >
          Loading preview…
        </div>
      ) : display ? (
        <img
          src={display}
          alt=""
          onError={() => {
            if (isStoredMediaKey(value)) refreshSignedPreview();
          }}
          className={`rounded-lg border border-slate-200 object-cover ${
            compact ? "h-24 w-full max-w-xs" : "h-36 w-full max-w-md"
          }`}
        />
      ) : (
        <div
          className={`flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400 ${
            compact ? "h-20 max-w-xs" : "h-28 max-w-md"
          }`}
        >
          {value && isStoredMediaKey(value) ? "Preview unavailable" : "No image"}
        </div>
      )}
    </div>
  );
}
