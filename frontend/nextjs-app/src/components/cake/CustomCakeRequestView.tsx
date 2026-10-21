"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { coatings, otherShape, shapes, tierCounts } from "@/data/cake";
import { useCakeRequest } from "@/hooks/useCakeRequest";
import { ArrowLeftIcon } from "../catalog/Icons";
import { ChoiceChips, Field, FormSection, fieldClass } from "./FormControls";
import PickupScheduler from "./PickupScheduler";
import ReferenceImages from "./ReferenceImages";
import RequestConfirmation from "./RequestConfirmation";
import RequestSummary from "./RequestSummary";
import SweetTableSection from "./SweetTableSection";
import TierFields from "./TierFields";

const coatingLabels = coatings.map((coating) => coating.label);

export default function CustomCakeRequestView() {
  const request = useCakeRequest();
  const { errors } = request;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (request.submit()) {
      window.scrollTo({ top: 0 });
      return;
    }
    // Espera al render de los errores y lleva la vista al primero.
    requestAnimationFrame(() => document.querySelector("form [role='alert']")?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <header className="flex items-center justify-between gap-4 border-b border-line bg-cream px-4 py-4 sm:px-7 lg:px-12 lg:py-[18px]">
        <Link href="/" className="font-serif text-[32px] leading-none">
          Sweet<span className="text-terracotta">VG</span>
        </Link>
        <Link
          href="/"
          className="inline-flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-terracotta px-[18px] text-[15px] font-semibold text-terracotta-text hover:bg-blush"
        >
          <ArrowLeftIcon size={18} />
          Volver al catálogo
        </Link>
      </header>

      <main className="px-4 pb-12 pt-7 sm:px-7 lg:px-12 lg:pt-9">
        {request.trackingNumber ? (
          <RequestConfirmation trackingNumber={request.trackingNumber} responseDeadline={request.responseDeadline} />
        ) : (
          <>
            <div className="mb-7 max-w-[62ch]">
              <h1 className="font-serif text-[34px] leading-[1.05] lg:text-[44px]">Solicitar torta personalizada</h1>
              <p className="mt-2 text-[17px] text-ink-soft">
                Diseñá tu torta por pisos, sabores y rellenos. Es una solicitud, no una compra: el negocio la revisa, calcula el
                monto final y recién entonces la confirmás con una seña.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
              <div className="flex flex-col gap-6">
                <FormSection title="1. Cubierta y forma">
                  <ChoiceChips
                    legend="Tipo de cubierta"
                    name="coating"
                    options={coatingLabels}
                    value={request.coating.label}
                    onChange={(label) => {
                      const selected = coatings.find((coating) => coating.label === label);
                      if (selected) request.setCoatingId(selected.id);
                    }}
                  />
                  <ChoiceChips
                    legend="Forma de la torta"
                    name="shape"
                    options={[...shapes]}
                    value={request.shape}
                    onChange={request.setShape}
                    error={errors.shape}
                  />
                  {request.shape === otherShape && (
                    <Field label="¿Qué forma querés?" htmlFor="shapeOther" error={errors.shapeOther}>
                      <input
                        id="shapeOther"
                        type="text"
                        value={request.shapeOther}
                        aria-invalid={Boolean(errors.shapeOther)}
                        aria-describedby={errors.shapeOther ? "shapeOther-error" : undefined}
                        onChange={(event) => request.setShapeOther(event.target.value)}
                        className={fieldClass}
                      />
                    </Field>
                  )}
                </FormSection>

                <FormSection title="2. Pisos" description="Completá el tamaño, peso, sabor y relleno de cada piso.">
                  <ChoiceChips
                    legend="Cantidad de pisos"
                    name="tierCount"
                    options={tierCounts.map(String)}
                    value={String(request.tiers.length)}
                    onChange={(count) => request.setTierCount(Number(count))}
                  />
                  {request.tiers.map((tier, index) => (
                    <TierFields
                      key={index}
                      index={index}
                      tier={tier}
                      shape={request.shape}
                      errors={errors}
                      onChange={(patch) => request.updateTier(index, patch)}
                    />
                  ))}
                </FormSection>

                <FormSection title="3. ¿Desea agregar una mesa dulce?">
                  <SweetTableSection
                    value={request.sweetTable}
                    onConfirm={request.setSweetTable}
                    onRemove={() => request.setSweetTable(null)}
                  />
                </FormSection>

                <FormSection title="4. Temática y dedicatoria">
                  <Field label="Temática y decoración" htmlFor="theme">
                    <textarea
                      id="theme"
                      rows={3}
                      value={request.theme}
                      onChange={(event) => request.setTheme(event.target.value)}
                      placeholder="Ej.: jardín de flores en tonos rosa y dorado"
                      className={`${fieldClass} py-3`}
                    />
                  </Field>
                  <Field label="Dedicatoria" htmlFor="dedication">
                    <input
                      id="dedication"
                      type="text"
                      value={request.dedication}
                      onChange={(event) => request.setDedication(event.target.value)}
                      placeholder="Ej.: ¡Feliz cumple, Sofi!"
                      className={fieldClass}
                    />
                  </Field>
                </FormSection>

                <FormSection title="5. Imágenes de referencia" description="Opcional. Ayudan al equipo a entender tu idea.">
                  <ReferenceImages images={request.images} onAdd={request.addImages} onRemove={request.removeImage} />
                </FormSection>

                <FormSection title="6. Fecha y hora de retiro" description="El retiro es presencial en el local.">
                  <PickupScheduler
                    today={request.today}
                    minDate={request.minPickupDate}
                    minDays={request.minDays}
                    value={request.pickup}
                    dateError={errors.pickupDate}
                    timeError={errors.pickupTime}
                    onChange={request.setPickup}
                  />
                </FormSection>
              </div>

              <RequestSummary
                coating={request.coating}
                shape={request.shape}
                shapeOther={request.isOtherShape ? request.shapeOther : ""}
                tiers={request.tiers}
                totals={request.totals}
                hasSweetTable={Boolean(request.sweetTable)}
                pickup={request.pickup}
                hasErrors={Object.keys(errors).length > 0}
              />
            </form>
          </>
        )}
      </main>
    </div>
  );
}
