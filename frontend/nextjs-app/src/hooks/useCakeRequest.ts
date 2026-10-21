import { useCallback, useMemo, useState } from "react";
import { minDaysCake, minDaysWithSweetTable, otherShape, responseDays, sweetTableProducts } from "@/data/cake";
import {
  createEmptyTier,
  getBasePrice,
  getCoating,
  getSweetTableSubtotal,
  getTotalPortions,
  getTotalWeight,
  resizeTiers,
  validateRequest,
} from "@/lib/cake";
import { addDays, getMinPickupDate, isSelectableDate } from "@/lib/schedule";
import type { CoatingId, FormErrors, PickupSelection, ReferenceImage, SweetTableOrder, TierForm } from "@/types/cake";
import { useToday } from "./useToday";

export function useCakeRequest() {
  const today = useToday();
  const [coatingId, setCoatingId] = useState<CoatingId>("cream");
  const [shape, setShapeState] = useState("");
  const [shapeOther, setShapeOther] = useState("");
  const [tiers, setTiers] = useState<TierForm[]>([createEmptyTier()]);
  const [sweetTable, setSweetTableState] = useState<SweetTableOrder | null>(null);
  const [theme, setTheme] = useState("");
  const [dedication, setDedication] = useState("");
  const [images, setImages] = useState<ReferenceImage[]>([]);
  const [pickup, setPickup] = useState<PickupSelection | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [trackingNumber, setTrackingNumber] = useState<string | null>(null);

  const coating = getCoating(coatingId);
  const minDays = sweetTable ? minDaysWithSweetTable : minDaysCake;
  const minPickupDate = today ? getMinPickupDate(today, minDays) : null;

  const setShape = useCallback((value: string) => {
    setShapeState(value);
    setTiers((current) => current.map((tier) => ({ ...tier, sizeId: "" })));
  }, []);

  const setTierCount = useCallback((count: number) => setTiers((current) => resizeTiers(current, count)), []);

  const updateTier = useCallback((index: number, patch: Partial<TierForm>) => {
    setTiers((current) => current.map((tier, i) => (i === index ? { ...tier, ...patch } : tier)));
  }, []);

  // Cambiar la anticipación mínima puede invalidar la fecha ya elegida.
  const setSweetTable = useCallback(
    (order: SweetTableOrder | null) => {
      setSweetTableState(order);
      if (!today) return;
      const nextMin = getMinPickupDate(today, order ? minDaysWithSweetTable : minDaysCake);
      setPickup((current) => (current && !isSelectableDate(current.date, nextMin) ? null : current));
    },
    [today],
  );

  const addImages = useCallback((accepted: ReferenceImage[]) => setImages((current) => [...current, ...accepted]), []);
  const removeImage = useCallback((id: string) => {
    setImages((current) => {
      current.filter((image) => image.id === id).forEach((image) => URL.revokeObjectURL(image.previewUrl));
      return current.filter((image) => image.id !== id);
    });
  }, []);

  const totals = useMemo(() => {
    const basePrice = getBasePrice(coating, tiers);
    const sweetTableSubtotal = getSweetTableSubtotal(sweetTable, sweetTableProducts);
    return {
      weight: getTotalWeight(tiers),
      portions: getTotalPortions(shape, tiers),
      basePrice,
      sweetTableSubtotal,
      total: basePrice + sweetTableSubtotal,
    };
  }, [coating, tiers, shape, sweetTable]);

  const submit = useCallback((): boolean => {
    const found = validateRequest({ shape, shapeOther, tiers, pickup });
    setErrors(found);
    if (Object.keys(found).length > 0) return false;
    setTrackingNumber(`SV-${Date.now().toString(36).toUpperCase()}`);
    return true;
  }, [shape, shapeOther, tiers, pickup]);

  const responseDeadline = today ? addDays(today, responseDays) : null;

  return {
    today,
    coating,
    setCoatingId,
    shape,
    setShape,
    isOtherShape: shape === otherShape,
    shapeOther,
    setShapeOther,
    tiers,
    setTierCount,
    updateTier,
    sweetTable,
    setSweetTable,
    theme,
    setTheme,
    dedication,
    setDedication,
    images,
    addImages,
    removeImage,
    pickup,
    setPickup,
    minPickupDate,
    minDays,
    totals,
    errors,
    submit,
    trackingNumber,
    responseDeadline,
  };
}
