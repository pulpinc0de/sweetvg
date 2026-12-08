import { Plus } from "lucide-react";

// Los plazos y la seña los configura el Administrador: acá no se escriben números que puedan
// quedar viejos; la tienda los muestra antes de pagar.
const PREGUNTAS = [
  {
    pregunta: "¿Hacen envíos a domicilio?",
    respuesta:
      "No. Todo se retira en nuestro local de Eldorado, Misiones. La dirección está al pie de la página.",
  },
  {
    pregunta: "¿En qué horarios puedo retirar mi compra?",
    respuesta: "De lunes a viernes de 8 a 12 y de 16 a 20, y los sábados de 8 a 12. Elegís el día y la hora al comprar.",
  },
  {
    pregunta: "¿Cómo se paga?",
    respuesta:
      "En la tienda online, con billetera virtual (MercadoPago). En el local podés pagar en efectivo, por transferencia o con QR.",
  },
  {
    pregunta: "¿Cómo encargo una torta personalizada o una mesa dulce?",
    respuesta:
      "La armás en la tienda y ves el precio mientras elegís. Para confirmarla pagás una seña y el resto lo abonás cuando está lista, online o al retirarla.",
  },
  {
    pregunta: "¿Con cuánta anticipación tengo que pedirla?",
    respuesta:
      "Depende de si pedís torta, mesa dulce o las dos. Al armar el pedido, el calendario solo te deja elegir fechas disponibles.",
  },
  {
    pregunta: "¿Puedo cancelar un pedido personalizado?",
    respuesta:
      "Sí, desde Mis pedidos, dentro del plazo que te mostramos antes de pagar y mientras no haya entrado en producción. La seña no se devuelve.",
  },
  {
    pregunta: "¿Necesito crear una cuenta?",
    respuesta: "Para mirar el catálogo, no. Para comprar online, sí. En el local podés comprar sin registrarte.",
  },
] as const;

/** El final de la portada: las dudas más comunes, que se abren de a una. */
export function PreguntasFrecuentes() {
  return (
    <section id="preguntas-frecuentes" aria-labelledby="titulo-preguntas" className="scroll-mt-24 py-16 md:py-20">
      <div className="mx-auto grid max-w-6xl items-start gap-10 px-4 md:grid-cols-[1fr_1.2fr]">
        <h2 id="titulo-preguntas" className="revelar max-w-sm font-serif text-4xl leading-tight md:text-5xl">
          Preguntas frecuentes
        </h2>
        <div className="revelar divide-y divide-border">
          {PREGUNTAS.map(({ pregunta, respuesta }) => (
            // Con el mismo `name`, al abrir una se cierra la anterior.
            <details key={pregunta} name="preguntas-frecuentes" className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 py-4 font-medium text-ink hover:text-terracotta-text [&::-webkit-details-marker]:hidden">
                <Plus
                  aria-hidden="true"
                  className="size-5 shrink-0 text-terracotta transition-transform group-open:rotate-45"
                />
                {pregunta}
              </summary>
              <p className="pb-4 pl-8 leading-relaxed text-ink-soft">{respuesta}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
