import type { Metadata } from "next";
import { FranjaDeValores } from "@/components/sitio/FranjaDeValores";
import { InvitacionFinal } from "@/components/sitio/InvitacionFinal";
import { MuestraDeVidriera } from "@/components/sitio/MuestraDeVidriera";
import { PortadaInicio } from "@/components/sitio/PortadaInicio";

export const metadata: Metadata = {
  title: "SweetVG · Pasteles deliciosos para cada ocasión",
  description:
    "Pastelería artesanal de Vanesa Gamón en Eldorado, Misiones. Descubrí nuestra vidriera y pedí una torta personalizada para tu ocasión especial.",
};

export default function InicioDeLaTienda() {
  return (
    <>
      <PortadaInicio />
      <FranjaDeValores />
      <MuestraDeVidriera />
      <InvitacionFinal />
    </>
  );
}
