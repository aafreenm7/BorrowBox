"use client";

import React, { useEffect, useRef } from "react";
import { ImagePlus, Plus, Star, X } from "lucide-react";
import { ResilientImage } from "@/components/shared/ResilientImage";

const LOCAL_SAMPLE_IMAGES = [
  { label: "TI-84 Calculator", url: "/images/items/ti84_calculator.png" },
  { label: "Chemistry Textbook", url: "/images/items/organic_chemistry.png" },
  { label: "ANC Headphones", url: "/images/items/sony_headphones.png" },
  { label: "Vernier Caliper", url: "/images/items/vernier_calipers.png" },
];

interface ImagePickerFieldProps {
  images: string[];
  onChange: (nextImages: string[]) => void;
  maxImages?: number;
}

/**
 * Multi-image picker using temporary Object URLs (revoked on remove/unmount)
 * plus local static product image presets. Never writes base64 to localStorage.
 */
export function ImagePickerField({
  images,
  onChange,
  maxImages = 5,
}: ImagePickerFieldProps) {
  const createdObjectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const tracked = createdObjectUrlsRef.current;
    return () => {
      tracked.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const remaining = maxImages - images.length;
    const nextUrls = files.slice(0, Math.max(0, remaining)).map((file) => {
      const objUrl = URL.createObjectURL(file);
      createdObjectUrlsRef.current.push(objUrl);
      return objUrl;
    });
    if (nextUrls.length > 0) {
      onChange([...images, ...nextUrls]);
    }
    e.target.value = "";
  };

  const handleRemove = (index: number) => {
    const target = images[index];
    if (target && target.startsWith("blob:")) {
      URL.revokeObjectURL(target);
      createdObjectUrlsRef.current = createdObjectUrlsRef.current.filter(
        (u) => u !== target
      );
    }
    onChange(images.filter((_, i) => i !== index));
  };

  const handleAddSample = (url: string) => {
    if (images.length >= maxImages) return;
    onChange([...images, url]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[14px] font-semibold text-on-surface">
          Item Photos
        </span>
        <span className="text-[12px] text-on-surface-variant tabular-nums">
          {images.length} / {maxImages} selected
        </span>
      </div>

      <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
        {images.map((src, idx) => (
          <div
            key={`${src}-${idx}`}
            className="relative w-24 h-24 rounded-xl overflow-hidden bg-surface-container shrink-0 border border-outline-variant/30"
          >
            <ResilientImage
              src={src}
              alt={`Listing preview ${idx + 1}`}
              className="w-full h-full object-cover"
            />
            {idx === 0 && (
              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-primary-container/85 text-on-primary text-[10px] font-bold inline-flex items-center gap-0.5">
                <Star className="w-2.5 h-2.5 fill-current" />
                Cover
              </span>
            )}
            <button
              type="button"
              aria-label={`Remove photo ${idx + 1}`}
              onClick={() => handleRemove(idx)}
              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-primary-container/80 text-on-primary flex items-center justify-center hover:bg-error cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}

        {images.length < maxImages && (
          <label className="w-24 h-24 rounded-xl bg-surface-container-low hover:bg-surface-container border border-dashed border-outline-variant flex flex-col items-center justify-center text-center p-2 cursor-pointer shrink-0 transition-colors">
            <ImagePlus className="w-5 h-5 text-secondary mb-1" />
            <span className="text-[11px] font-semibold text-on-surface">
              Upload Photo
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFiles}
              className="hidden"
            />
          </label>
        )}
      </div>

      {images.length < maxImages && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-on-surface-variant mr-1">
            Quick local samples:
          </span>
          {LOCAL_SAMPLE_IMAGES.map((sample) => (
            <button
              key={sample.url}
              type="button"
              onClick={() => handleAddSample(sample.url)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-low hover:bg-surface-container text-[11px] font-semibold text-on-surface cursor-pointer"
            >
              <Plus className="w-3 h-3 text-secondary" />
              {sample.label}
            </button>
          ))}
        </div>
      )}

      <p className="text-[11px] text-on-surface-variant">
        Uploaded files use temporary browser object URLs during your session
        (base64 image payloads are never written to localStorage).
      </p>
    </div>
  );
}
