import { CakeSlice, CalendarDays, ClipboardList, Cookie, Home, Package, ShoppingBag } from "lucide-react";
import Image from "next/image";
import { Alert, AlertDescription, AlertTitle } from "@/components/primitivos/alert";
import { Badge } from "@/components/primitivos/badge";
import { Button } from "@/components/primitivos/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/primitivos/card";
import { Input } from "@/components/primitivos/input";
import { Label } from "@/components/primitivos/label";
import { Skeleton } from "@/components/primitivos/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/primitivos/table";
import { Textarea } from "@/components/primitivos/textarea";
import { Logo } from "@/components/ui/Logo";

/**
 * PÁGINA TEMPORAL de muestra del rediseño (parte 0). No es parte del sistema: se borra al
 * aprobar la dirección visual. Todos los datos son de ejemplo.
 */

const PRODUCTOS = [
  { nombre: "Chocotorta", detalle: "Entera o por porción", precio: "$ 18.500", foto: "chocotorta.jpg", estado: "Disponible" },
  { nombre: "Caja dulce clásica", detalle: "12 piezas surtidas", precio: "$ 9.800", foto: "caja-dulce-clasica.jpg", estado: "Disponible" },
  { nombre: "Alfajores de maicena", detalle: "Docena", precio: "$ 6.200", foto: "alfajores-de-maicena.jpg", estado: "Pocas unidades" },
];

const PEDIDOS = [
  { numero: "P-0142", cliente: "Lucía Benítez", entrega: "12/12 · 10:00", estado: "Señado", tono: "aviso" },
  { numero: "P-0141", cliente: "Marcos Ortiz", entrega: "10/12 · 17:30", estado: "En producción", tono: "info" },
  { numero: "P-0139", cliente: "Camila Rojas", entrega: "08/12 · 09:00", estado: "Listo para entrega", tono: "ok" },
] as const;

const TONOS = {
  ok: "bg-accent text-accent-foreground",
  aviso: "bg-[#f9e8c4] text-[#7a4b00]",
  info: "bg-secondary text-secondary-foreground",
} as const;

const MENU = [
  { texto: "Inicio", icono: Home, activo: true },
  { texto: "Punto de venta", icono: ShoppingBag, activo: false },
  { texto: "Pedidos", icono: ClipboardList, activo: false },
  { texto: "Producción", icono: CalendarDays, activo: false },
  { texto: "Inventario", icono: Package, activo: false },
];

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-serif text-2xl text-foreground">{titulo}</h2>
      {children}
    </section>
  );
}

export default function VistaPrevia() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Encabezado + portada: el beige es el protagonista. */}
      <header className="border-b border-border bg-beige">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Logo />
          <nav className="flex items-center gap-1">
            <Button variant="ghost" className="text-terracotta-text">Ingresar</Button>
            <Button>Crear cuenta</Button>
          </nav>
        </div>
      </header>

      <section className="bg-beige">
        <div className="mx-auto grid max-w-5xl items-center gap-8 px-4 py-14 md:grid-cols-2">
          <div className="flex flex-col items-start gap-5">
            <Badge className="bg-accent text-accent-foreground">
              <Cookie /> Hecho a mano en Eldorado
            </Badge>
            <h1 className="font-serif text-4xl leading-tight md:text-5xl">Pastelería artesanal</h1>
            <p className="max-w-md text-lg text-ink-soft">
              Tortas, porciones, cajas dulces y mesas dulces para cada ocasión.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button size="lg">Armar mi torta</Button>
              <Button size="lg" variant="outline" className="bg-card">Ver la vidriera</Button>
            </div>
          </div>
          <div className="relative aspect-4/3 overflow-hidden rounded-3xl border border-border shadow-sm">
            <Image src="/catalogo/chocotorta.jpg" alt="Chocotorta" fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover" />
          </div>
        </div>
      </section>

      <main className="mx-auto flex max-w-5xl flex-col gap-14 px-4 py-12">
        <Seccion titulo="Vidriera">
          <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
            {PRODUCTOS.map((p) => (
              <Card key={p.nombre} className="overflow-hidden pt-0">
                <div className="relative aspect-4/3">
                  <Image src={`/catalogo/${p.foto}`} alt={p.nombre} fill sizes="(min-width: 768px) 30vw, 100vw" className="object-cover" />
                </div>
                <CardHeader>
                  <CardTitle className="font-serif text-xl">{p.nombre}</CardTitle>
                  <CardDescription>{p.detalle}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Badge className={p.estado === "Disponible" ? "bg-accent text-accent-foreground" : "bg-[#f9e8c4] text-[#7a4b00]"}>
                    {p.estado}
                  </Badge>
                </CardContent>
                <CardFooter className="justify-between">
                  <span className="text-lg font-bold text-terracotta-text">{p.precio}</span>
                  <Button size="sm">Agregar</Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </Seccion>

        <Seccion titulo="Formulario con error del servidor">
          <Card className="max-w-lg">
            <CardHeader>
              <CardTitle>Registrar cliente</CardTitle>
              <CardDescription>Los campos con * son obligatorios.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="nombre">Nombre *</Label>
                <Input id="nombre" defaultValue="Lucía" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="telefono">Teléfono *</Label>
                <Input id="telefono" defaultValue="3751 44-1234" aria-invalid />
                <p role="alert" className="text-sm font-medium text-destructive">Ya existe un cliente con ese teléfono.</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="nota">Nota</Label>
                <Textarea id="nota" placeholder="Opcional" />
              </div>
              <Alert>
                <CakeSlice />
                <AlertTitle>Recordá</AlertTitle>
                <AlertDescription>La seña del 50% no se devuelve si cancelás el pedido.</AlertDescription>
              </Alert>
            </CardContent>
            <CardFooter className="gap-2">
              <Button>Guardar</Button>
              <Button variant="outline">Cancelar</Button>
            </CardFooter>
          </Card>
        </Seccion>

        <Seccion titulo="Panel interno">
          <div className="grid overflow-hidden rounded-2xl border border-border bg-card md:grid-cols-[14rem_1fr]">
            <aside className="flex flex-col gap-1 border-b border-border bg-beige p-3 md:border-r md:border-b-0">
              {MENU.map(({ texto, icono: Icono, activo }) => (
                <div
                  key={texto}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${
                    activo ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-card/60"
                  }`}
                >
                  <Icono className="size-4" /> {texto}
                </div>
              ))}
            </aside>
            <div className="flex flex-col gap-5 p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ["Pedidos en curso", "7"],
                  ["Listos para entregar", "2"],
                  ["Lotes por vencer", "1"],
                ].map(([titulo, valor]) => (
                  <Card key={titulo} size="sm" className="bg-muted/60">
                    <CardHeader>
                      <CardDescription>{titulo}</CardDescription>
                      <CardTitle className="font-serif text-3xl">{valor}</CardTitle>
                    </CardHeader>
                  </Card>
                ))}
                <Card size="sm"><CardHeader><Skeleton className="h-4 w-24" /><Skeleton className="h-8 w-12" /></CardHeader></Card>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pedido</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Entrega</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {PEDIDOS.map((p) => (
                    <TableRow key={p.numero}>
                      <TableCell className="font-semibold">{p.numero}</TableCell>
                      <TableCell>{p.cliente}</TableCell>
                      <TableCell>{p.entrega}</TableCell>
                      <TableCell><Badge className={TONOS[p.tono]}>{p.estado}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </Seccion>
      </main>

      <footer className="border-t border-border bg-beige">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-6 text-sm text-ink-soft">
          <span>SweetVG · Eldorado, Misiones</span>
          <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-oliva" /> Retiro en el local</span>
        </div>
      </footer>
    </div>
  );
}
