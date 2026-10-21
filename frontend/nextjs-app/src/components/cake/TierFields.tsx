import { fillings, flavors, minTierWeightKg, otherOption, sizesByShape } from "@/data/cake";
import { getTierPortions } from "@/lib/cake";
import type { FormErrors, TierForm } from "@/types/cake";
import { Field, fieldClass } from "./FormControls";

interface TierFieldsProps {
  index: number;
  tier: TierForm;
  shape: string;
  errors: FormErrors;
  onChange: (patch: Partial<TierForm>) => void;
}

interface OptionSelectProps {
  id: string;
  value: string;
  options: { value: string; label: string }[];
  disabled?: boolean;
  error?: string;
  onChange: (value: string) => void;
}

function OptionSelect({ id, value, options, disabled, error, onChange }: OptionSelectProps) {
  return (
    <select
      id={id}
      value={value}
      disabled={disabled}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      onChange={(event) => onChange(event.target.value)}
      className={`${fieldClass} disabled:cursor-not-allowed disabled:opacity-60`}
    >
      <option value="">Elegí una opción</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

interface TextInputProps {
  id: string;
  value: string;
  error?: string;
  inputMode?: "decimal";
  onChange: (value: string) => void;
}

function TextInput({ id, value, error, inputMode, onChange }: TextInputProps) {
  return (
    <input
      id={id}
      type="text"
      inputMode={inputMode}
      value={value}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      onChange={(event) => onChange(event.target.value)}
      className={fieldClass}
    />
  );
}

const toOptions = (values: string[]) => values.map((value) => ({ value, label: value }));

export default function TierFields({ index, tier, shape, errors, onChange }: TierFieldsProps) {
  const prefix = `tier-${index}`;
  const sizes = sizesByShape[shape] ?? [];
  const portions = getTierPortions(shape, tier);

  return (
    <fieldset className="rounded-2xl border border-line bg-cream p-4 sm:p-5">
      <legend className="px-2 font-serif text-xl">Piso {index + 1}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Tamaño"
          htmlFor={`${prefix}-size`}
          error={errors[`${prefix}-size`]}
          hint={shape ? undefined : "Elegí primero la forma de la torta."}
        >
          <OptionSelect
            id={`${prefix}-size`}
            value={tier.sizeId}
            disabled={!shape}
            error={errors[`${prefix}-size`]}
            options={sizes.map((size) => ({ value: size.id, label: `${size.label} · ${size.portions} porciones` }))}
            onChange={(sizeId) => onChange({ sizeId })}
          />
        </Field>

        <Field
          label="Peso estimado (kg)"
          htmlFor={`${prefix}-weight`}
          error={errors[`${prefix}-weight`]}
          hint={`Mínimo ${minTierWeightKg} kg por piso.`}
        >
          <TextInput
            id={`${prefix}-weight`}
            inputMode="decimal"
            value={tier.weightKg}
            error={errors[`${prefix}-weight`]}
            onChange={(weightKg) => onChange({ weightKg })}
          />
        </Field>

        <Field label="Sabor de la masa" htmlFor={`${prefix}-flavor`} error={errors[`${prefix}-flavor`]}>
          <OptionSelect
            id={`${prefix}-flavor`}
            value={tier.flavor}
            error={errors[`${prefix}-flavor`]}
            options={toOptions(flavors)}
            onChange={(flavor) => onChange({ flavor })}
          />
        </Field>

        <Field label="Relleno" htmlFor={`${prefix}-filling`} error={errors[`${prefix}-filling`]}>
          <OptionSelect
            id={`${prefix}-filling`}
            value={tier.filling}
            error={errors[`${prefix}-filling`]}
            options={toOptions(fillings)}
            onChange={(filling) => onChange({ filling })}
          />
        </Field>

        {tier.flavor === otherOption && (
          <Field label="Describí el sabor" htmlFor={`${prefix}-flavorOther`} error={errors[`${prefix}-flavorOther`]}>
            <TextInput
              id={`${prefix}-flavorOther`}
              value={tier.flavorOther}
              error={errors[`${prefix}-flavorOther`]}
              onChange={(flavorOther) => onChange({ flavorOther })}
            />
          </Field>
        )}

        {tier.filling === otherOption && (
          <Field
            label="Describí el relleno"
            htmlFor={`${prefix}-fillingOther`}
            error={errors[`${prefix}-fillingOther`]}
            hint="Aclaración sin impacto en el costeo."
          >
            <TextInput
              id={`${prefix}-fillingOther`}
              value={tier.fillingOther}
              error={errors[`${prefix}-fillingOther`]}
              onChange={(fillingOther) => onChange({ fillingOther })}
            />
          </Field>
        )}
      </div>

      <p className="mt-4 inline-flex rounded-full bg-butter px-3.5 py-1.5 text-sm font-semibold text-amber-text" aria-live="polite">
        {portions > 0 ? `≈ ${portions} porciones en este piso` : "Porciones estimadas: elegí un tamaño"}
      </p>
    </fieldset>
  );
}
