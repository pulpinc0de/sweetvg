import { Transform } from 'class-transformer';

/** Quita los espacios del principio y del final de un texto antes de validarlo. */
export const Recortar = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
