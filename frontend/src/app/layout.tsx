import type { Metadata } from "next";
import { Figtree, Young_Serif } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

const youngSerif = Young_Serif({
  variable: "--font-young-serif",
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
      className={`${figtree.variable} ${youngSerif.variable} antialiased`}
    >
      <body className="min-h-screen bg-background text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
