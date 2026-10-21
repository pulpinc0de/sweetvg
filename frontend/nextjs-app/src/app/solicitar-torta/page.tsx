import type { Metadata } from "next";
import CustomCakeRequestView from "@/components/cake/CustomCakeRequestView";

export const metadata: Metadata = {
  title: "Solicitar torta personalizada · SweetVG",
  description: "Diseñá tu torta por pisos, sabores y rellenos y envianos tu solicitud.",
};

export default function CustomCakePage() {
  return <CustomCakeRequestView />;
}
