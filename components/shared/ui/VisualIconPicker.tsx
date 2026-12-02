"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, SmilePlus, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { compressIconImage, isImageDataUrl } from "@/lib/imageUpload";
import { VISUAL_ICON_OPTIONS } from "@/lib/visualIcons";

interface VisualIconPickerProps {
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
}

export function VisualIconPicker({
  value,
  onChange,
  compact = false,
}: VisualIconPickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState("");
  const options = compact
    ? VISUAL_ICON_OPTIONS.slice(0, 14)
    : VISUAL_ICON_OPTIONS;

  const hasCustomImage = isImageDataUrl(value);

  // Solo comprime localmente para vista previa; se sube a Supabase al guardar el registro
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError("");
    try {
      const compressed = await compressIconImage(file, 96);
      onChange(compressed);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Error al cargar la imagen.",
      );
    }
  };

  return (
    <div className="space-y-2">
      <div className="border-border bg-surface/50 flex flex-wrap items-center gap-1.5 rounded-2xl border p-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {hasCustomImage ? (
          <div className="border-primary bg-primary-soft relative flex h-9 items-center gap-1.5 rounded-xl border-2 px-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt="Ícono personalizado"
              className="h-6 w-6 rounded-lg object-cover"
            />
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Quitar imagen personalizada"
              className="text-primary hover:bg-primary/20 flex h-5 w-5 cursor-pointer items-center justify-center rounded-md"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Subir imagen propia como ícono"
            className="border-primary/50 bg-card text-primary hover:bg-primary-soft inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-dashed px-2.5 text-xs font-bold transition-colors"
          >
            <ImagePlus className="h-4 w-4 shrink-0" />
            <span>Subir imagen</span>
          </button>
        )}

        {options.map((opt) => {
          const selected = value === opt.emoji;
          return (
            <button
              key={opt.emoji}
              type="button"
              title={opt.label}
              aria-label={opt.label}
              aria-pressed={selected}
              onClick={() => onChange(selected ? "" : opt.emoji)}
              className={cn(
                "flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-lg transition-all hover:scale-105",
                selected
                  ? "border-primary bg-primary-soft border-2 shadow-xs"
                  : "bg-card hover:border-border border border-transparent",
              )}
            >
              <span aria-hidden="true">{opt.emoji}</span>
            </button>
          );
        })}
      </div>

      {uploadError && (
        <p className="text-danger text-xs font-semibold">{uploadError}</p>
      )}
    </div>
  );
}

interface VisualIconPopoverButtonProps {
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
  align?: "left" | "right";
}

export function VisualIconPopoverButton({
  value,
  onChange,
  compact = true,
  align = "right",
}: VisualIconPopoverButtonProps) {
  const [open, setOpen] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const options = compact
    ? VISUAL_ICON_OPTIONS.slice(0, 14)
    : VISUAL_ICON_OPTIONS;
  const hasCustomImage = isImageDataUrl(value);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError("");
    try {
      const compressed = await compressIconImage(file, 96);
      onChange(compressed);
      setOpen(false);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Error al cargar la imagen.",
      );
    }
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          value
            ? "Cambiar ícono del evento"
            : "Elegir ícono opcional (automático si lo dejas vacío)"
        }
        title={
          value
            ? "Cambiar ícono"
            : "Ícono opcional (automático si lo dejas vacío)"
        }
        className={cn(
          "flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-xl border transition-all focus-visible:ring-2 focus-visible:outline-none",
          value
            ? "border-primary/40 bg-primary-soft/60 text-foreground hover:border-primary focus-visible:ring-primary/30"
            : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-card-hover hover:text-foreground focus-visible:ring-primary/25",
        )}
      >
        {hasCustomImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt="Ícono elegido"
            className="h-7 w-7 rounded-lg object-cover"
          />
        ) : value ? (
          <span className="text-lg leading-none" aria-hidden="true">
            {value}
          </span>
        ) : (
          <SmilePlus className="h-4.5 w-4.5" />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Selector de ícono"
          className={cn(
            "border-border bg-card absolute top-full z-30 mt-1.5 w-64 rounded-2xl border p-2.5 shadow-lg",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
            <span className="text-muted-foreground text-[11px] font-semibold uppercase tracking-wide">
              Ícono (opcional)
            </span>
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="text-primary hover:bg-primary-soft inline-flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-bold transition-colors"
              >
                <X className="h-3 w-3" />
                Automático
              </button>
            )}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {options.map((opt) => {
              const selected = value === opt.emoji;
              return (
                <button
                  key={opt.emoji}
                  type="button"
                  title={opt.label}
                  aria-label={opt.label}
                  aria-pressed={selected}
                  onClick={() => {
                    onChange(selected ? "" : opt.emoji);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-base transition-all hover:scale-105",
                    selected
                      ? "border-primary bg-primary-soft border-2"
                      : "bg-surface/60 hover:bg-card-hover border border-transparent",
                  )}
                >
                  <span aria-hidden="true">{opt.emoji}</span>
                </button>
              );
            })}
          </div>

          <div className="border-border/70 mt-2 border-t pt-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="border-primary/40 bg-background text-primary hover:bg-primary-soft inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed px-2.5 py-1.5 text-xs font-bold transition-colors"
            >
              <ImagePlus className="h-3.5 w-3.5 shrink-0" />
              <span>Subir imagen</span>
            </button>
          </div>

          {uploadError && (
            <p className="text-danger mt-1.5 text-[11px] font-semibold">
              {uploadError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
