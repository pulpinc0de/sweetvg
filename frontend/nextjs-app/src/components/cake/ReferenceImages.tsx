"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { acceptedImageTypes, maxImageSizeMb, maxReferenceImages } from "@/data/cake";
import type { ReferenceImage } from "@/types/cake";
import { ImageIcon } from "../catalog/Icons";
import { outlineButtonClass } from "./FormControls";

interface ReferenceImagesProps {
  images: ReferenceImage[];
  onAdd: (images: ReferenceImage[]) => void;
  onRemove: (id: string) => void;
}

const maxBytes = maxImageSizeMb * 1024 * 1024;

export default function ReferenceImages({ images, onAdd, onRemove }: ReferenceImagesProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [rejections, setRejections] = useState<string[]>([]);

  const handleSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";

    const messages: string[] = [];
    const accepted: ReferenceImage[] = [];
    let slots = maxReferenceImages - images.length;

    for (const file of files) {
      if (!acceptedImageTypes.includes(file.type)) {
        messages.push(`${file.name}: solo se admiten imágenes JPG o PNG.`);
      } else if (file.size > maxBytes) {
        messages.push(`${file.name}: supera el máximo de ${maxImageSizeMb} MB.`);
      } else if (slots <= 0) {
        messages.push(`${file.name}: ya alcanzaste el máximo de ${maxReferenceImages} imágenes.`);
      } else {
        slots -= 1;
        accepted.push({ id: crypto.randomUUID(), file, previewUrl: URL.createObjectURL(file) });
      }
    }

    setRejections(messages);
    if (accepted.length > 0) onAdd(accepted);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          id="referenceImages"
          type="file"
          multiple
          accept={acceptedImageTypes.join(",")}
          onChange={handleSelect}
          className="sr-only"
        />
        <button
          type="button"
          disabled={images.length >= maxReferenceImages}
          onClick={() => inputRef.current?.click()}
          className={`${outlineButtonClass} inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-45`}
        >
          <ImageIcon size={20} />
          Adjuntar imágenes
        </button>
        <span className="text-sm text-ink-soft">
          {images.length} de {maxReferenceImages} · JPG o PNG, hasta {maxImageSizeMb} MB cada una
        </span>
      </div>

      {rejections.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1 text-sm font-medium text-[#9a2f12]">
          {rejections.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}

      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {images.map((image) => (
            <li key={image.id} className="relative overflow-hidden rounded-[14px] border border-line bg-cream">
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:), no optimizable */}
              <img src={image.previewUrl} alt={`Referencia: ${image.file.name}`} className="aspect-square w-full object-cover" />
              <button
                type="button"
                aria-label={`Quitar ${image.file.name}`}
                onClick={() => onRemove(image.id)}
                className="absolute right-1.5 top-1.5 flex size-9 items-center justify-center rounded-full bg-paper text-xl leading-none text-terracotta-text shadow hover:bg-blush"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
