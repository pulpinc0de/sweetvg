import { formatPrice, productDisplayName, stripedBackground } from "@/lib/catalog";
import type { CartLine } from "@/types/catalog";
import { AlertIcon, BagIcon } from "./Icons";
import QuantityStepper from "./QuantityStepper";

interface CartDrawerProps {
  lines: CartLine[];
  total: number;
  count: number;
  onClose: () => void;
  onChangeQuantity: (productId: number, delta: number) => void;
  onRemove: (productId: number) => void;
}

const closeButton = "size-11 rounded-full text-3xl leading-none hover:bg-blush";
const notice = "Los productos del carrito no se reservan hasta que pagues.";

export default function CartDrawer({ lines, total, count, onClose, onChangeQuantity, onRemove }: CartDrawerProps) {
  return (
    <>
      <div className="fixed inset-0 z-30 bg-ink/40" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Tu carrito"
        className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[460px] flex-col bg-cream shadow-[-12px_0_40px_rgba(74,47,34,.2)]"
      >
        <div className="flex items-center justify-between border-b border-line px-7 py-6">
          <h2 className="font-serif text-[28px]">
            Tu carrito{" "}
            {count > 0 && <span className="text-xl text-terracotta-text">({count})</span>}
          </h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className={closeButton}>×</button>
        </div>

        {lines.length === 0 ? (
          <>
            <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-6 text-center">
              <div className="flex size-[72px] items-center justify-center rounded-full bg-rose text-terracotta-text">
                <BagIcon size={32} />
              </div>
              <h3 className="font-serif text-2xl">Tu carrito está vacío</h3>
              <button
                type="button"
                onClick={onClose}
                className="mt-1.5 min-h-12 rounded-full bg-terracotta px-6 text-[15px] font-semibold text-white hover:bg-terracotta-dark"
              >
                Seguir mirando el catálogo
              </button>
            </div>
            <p className="border-t border-line px-6 py-3.5 text-center text-[13.5px] text-ink-soft">{notice}</p>
          </>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto px-7 py-2">
              {lines.map(({ product, quantity }) => (
                <li key={product.id} className="grid grid-cols-[72px_1fr] gap-4 border-b border-line py-[18px]">
                  <div
                    className="flex size-[72px] items-end rounded-[14px] p-1"
                    style={{ background: stripedBackground(product.tint, 8) }}
                  >
                    <span className="font-mono text-[9px] font-medium text-[#7a5a44]">foto</span>
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <div className="flex justify-between gap-2.5">
                      <div>
                        <div className="font-semibold leading-tight">{productDisplayName(product)}</div>
                        <div className="text-sm text-ink-soft">{formatPrice(product.price)} {product.unit}</div>
                      </div>
                      <div className="font-semibold tabular-nums">{formatPrice(product.price * quantity)}</div>
                    </div>
                    <div className="flex items-center justify-between gap-2.5">
                      <QuantityStepper
                        size="sm"
                        quantity={quantity}
                        onDecrease={() => onChangeQuantity(product.id, -1)}
                        onIncrease={() => onChangeQuantity(product.id, 1)}
                      />
                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        className="min-h-11 text-[14.5px] font-semibold text-terracotta-text underline"
                      >
                        Quitar
                      </button>
                    </div>
                    {quantity >= product.stock && (
                      <div className="flex items-start gap-2 rounded-[10px] bg-[#fbe3d9] px-3 py-2 text-sm text-[#7a2f16]">
                        <AlertIcon size={16} className="mt-[3px] flex-none" />
                        Solo quedan {product.stock} unidades disponibles
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 border-t border-line-strong bg-paper px-7 pb-7 pt-5">
              <div className="flex items-baseline justify-between font-serif text-[28px]">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
              <button
                type="button"
                className="min-h-[54px] rounded-full bg-terracotta text-[17px] font-semibold text-white hover:bg-terracotta-dark"
              >
                Continuar con la Compra
              </button>
              <p className="text-center text-[13.5px] text-ink-soft">{notice}</p>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
