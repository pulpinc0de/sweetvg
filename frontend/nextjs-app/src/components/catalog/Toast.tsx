import type { ToastMessage } from "@/types/catalog";
import { AlertIcon, CheckIcon } from "./Icons";

interface ToastProps {
  toast: ToastMessage;
  onViewCart: () => void;
}

const linkClass = "inline-flex min-h-11 items-center font-semibold underline";

export default function Toast({ toast, onViewCart }: ToastProps) {
  return (
    <div role="status" className="fixed bottom-6 left-1/2 z-20 w-[min(92vw,460px)] -translate-x-1/2">
      {toast.kind === "added" ? (
        <div className="flex items-center gap-3 rounded-2xl bg-[#2f4d1f] px-[18px] py-3.5 text-white shadow-[0_8px_24px_rgba(74,47,34,.18)]">
          <CheckIcon size={22} className="flex-none" />
          <div className="flex-1 font-semibold">Producto agregado al carrito</div>
          <button type="button" onClick={onViewCart} className={linkClass}>Ver carrito</button>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border-[1.5px] border-[#c9573a] bg-paper px-[18px] py-3.5 text-[#7a2f16] shadow-[0_8px_24px_rgba(74,47,34,.12)]">
          <AlertIcon size={22} className="mt-0.5 flex-none" />
          <div className="flex-1">
            <div className="font-semibold">Sin stock disponible</div>
            <div className="text-[14.5px]">{toast.detail}</div>
          </div>
          <button type="button" onClick={onViewCart} className={`${linkClass} text-terracotta-text`}>Ver carrito</button>
        </div>
      )}
    </div>
  );
}
