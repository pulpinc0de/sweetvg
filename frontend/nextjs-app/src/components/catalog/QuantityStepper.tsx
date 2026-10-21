interface QuantityStepperProps {
  quantity: number;
  onDecrease: () => void;
  onIncrease: () => void;
  disabled?: boolean;
  size?: "md" | "sm";
}

const sizes = {
  md: { wrapper: "h-12", button: "h-11 w-[46px] text-[22px]", value: "min-w-[30px]" },
  sm: { wrapper: "h-11", button: "h-10 w-[42px] text-xl", value: "min-w-7" },
};

export default function QuantityStepper({
  quantity,
  onDecrease,
  onIncrease,
  disabled = false,
  size = "md",
}: QuantityStepperProps) {
  const s = sizes[size];
  const buttonClass = `${s.button} rounded-full text-terracotta-text hover:bg-blush disabled:cursor-not-allowed`;
  return (
    <div
      className={`flex items-center rounded-full border-[1.5px] border-terracotta ${s.wrapper} ${disabled ? "opacity-45" : ""}`}
    >
      <button type="button" aria-label="Quitar una unidad" disabled={disabled} onClick={onDecrease} className={buttonClass}>
        −
      </button>
      <span className={`${s.value} text-center font-semibold tabular-nums`}>{quantity}</span>
      <button type="button" aria-label="Agregar una unidad" disabled={disabled} onClick={onIncrease} className={buttonClass}>
        +
      </button>
    </div>
  );
}
