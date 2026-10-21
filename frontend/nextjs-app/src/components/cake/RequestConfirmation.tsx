import Link from "next/link";
import { responseDays } from "@/data/cake";
import { formatLongDate } from "@/lib/schedule";
import { CheckIcon } from "../catalog/Icons";
import { primaryButtonClass } from "./FormControls";

interface RequestConfirmationProps {
  trackingNumber: string;
  responseDeadline: string | null;
}

export default function RequestConfirmation({ trackingNumber, responseDeadline }: RequestConfirmationProps) {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col items-center gap-3 rounded-[28px] bg-rose px-6 py-12 text-center sm:px-10">
      <div className="flex size-[84px] items-center justify-center rounded-full bg-paper text-[#2f4d1f]">
        <CheckIcon size={44} />
      </div>
      <h1 className="font-serif text-[34px] leading-[1.1]">¡Recibimos tu solicitud!</h1>
      <p className="max-w-[40ch] text-[17px] text-[#5a3d30]">
        Está en estado <strong>Pendiente</strong>: todavía no es un pedido. El negocio la revisará y te responderá en
        aproximadamente {responseDays} días{responseDeadline ? `, antes del ${formatLongDate(responseDeadline)}` : ""}.
      </p>
      <div className="mt-2 rounded-2xl bg-paper px-6 py-3">
        <div className="text-sm text-ink-soft">Número de seguimiento</div>
        <div className="font-serif text-2xl tracking-wide">{trackingNumber}</div>
      </div>
      <p className="max-w-[40ch] text-[14.5px] text-ink-soft">
        Podés seguir el estado de tu solicitud desde Mis Pedidos. La seña del 50% se abona recién cuando el negocio la confirme.
      </p>
      <Link href="/" className={`${primaryButtonClass} mt-2 inline-flex items-center`}>
        Volver al catálogo
      </Link>
    </div>
  );
}
