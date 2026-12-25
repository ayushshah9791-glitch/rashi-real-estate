"use client";

import React, { useRef, useState } from "react";
import { Upload, CheckCircle2, AlertCircle } from "lucide-react";

interface ImageUploadFieldProps {
  label: string;
  helper?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  maxDimension?: number;
  previewClassName?: string;
}

async function optimizeImageFileToDataUrl(file: File, maxDim: number): Promise<string> {
  if (file.type === "image/x-icon" || file.type === "image/vnd.microsoft.icon") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Unable to read icon file."));
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const outMime = file.type === "image/png" ? "image/png" : "image/webp";
        resolve(canvas.toDataURL(outMime, 0.86));
      };
      img.onerror = () => reject(new Error("Selected file is not a supported image."));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("Unable to read file."));
    reader.readAsDataURL(file);
  });
}

export default function ImageUploadField({
  label,
  helper,
  value,
  onChange,
  maxDimension = 1280,
  previewClassName = "w-20 h-14",
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedJustNow, setUploadedJustNow] = useState(false);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    setUploadedJustNow(false);

    try {
      const dataUrl = await optimizeImageFileToDataUrl(file, maxDimension);
      const res = await fetch("/api/superadmin/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          dataUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok || !json?.url) {
        throw new Error(json?.error || "Upload failed");
      }
      onChange(json.url);
      setUploadedJustNow(true);
      setTimeout(() => setUploadedJustNow(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="rounded-[18px] border-[1px] border-[#1D1D1F]/10 bg-[#FBFBFD] p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="block text-[0.75rem] font-semibold text-[#1D1D1F]">{label}</span>
          {helper && (
            <span className="block text-[0.75rem] text-[#6E6E73] mt-0.5">{helper}</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center gap-1.5 py-[0.45em] px-[1em] rounded-full bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/15 hover:border-[#8D7147] text-[0.75rem] font-medium text-[#1D1D1F] transition-colors cursor-pointer shrink-0 disabled:opacity-60 shadow-[0_2px_8px_rgba(0,0,0,0.03)]"
        >
          <Upload className="w-3.5 h-3.5 text-[#8D7147]" />
          <span>{uploading ? "Uploading..." : "Upload Image"}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/x-icon"
          onChange={handleFilePick}
          className="hidden"
        />
      </div>

      <div className="flex items-center gap-3">
        <div
          className={`${previewClassName} rounded-[12px] overflow-hidden border-[1px] border-[#1D1D1F]/12 bg-[#FFFFFF] shrink-0 flex items-center justify-center p-1`}
        >
          {value ? (
            <img
              src={value}
              alt={label}
              className="w-[100%] h-[100%] object-cover rounded-[8px]"
            />
          ) : (
            <span className="text-[0.6875rem] text-[#6E6E73]">No image</span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/assets/... or upload from computer"
            className="w-[100%] rounded-[10px] border-[1px] border-[#1D1D1F]/12 bg-[#FFFFFF] px-3 py-2 text-[0.75rem] text-[#1D1D1F] focus:outline-none focus:border-[#8D7147]"
          />
          {uploadedJustNow && (
            <span className="inline-flex items-center gap-1 text-[0.6875rem] text-emerald-700 font-medium">
              <CheckCircle2 className="w-3 h-3" />
              <span>Image ready in live preview</span>
            </span>
          )}
          {error && (
            <span className="inline-flex items-center gap-1 text-[0.6875rem] text-red-700 font-medium">
              <AlertCircle className="w-3 h-3" />
              <span>{error}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
