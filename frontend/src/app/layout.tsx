import type { Metadata } from "next";
import { Aboreto, Arizonia, Crimson_Text } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

// La letra de todo el sistema.
const crimson = Crimson_Text({
  variable: "--font-crimson",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

// La de los títulos destacados de la tienda.
const aboreto = Aboreto({
  variable: "--font-aboreto",
  subsets: ["latin"],
  weight: "400",
});

// Manuscrita, para la frase que cierra "Sobre nosotros".
const arizonia = Arizonia({
  variable: "--font-arizonia",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "SweetVG · Pastelería artesanal",
  description:
    "SweetVG, pastelería artesanal de Eldorado, Misiones: tortas, porciones, cajas dulces y mesas dulces.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${crimson.variable} ${aboreto.variable} ${arizonia.variable} antialiased`}
    >
      <body className="min-h-screen bg-background text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
