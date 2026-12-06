"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FormularioCliente } from "@/components/clientes/FormularioCliente";
import { BuscadorDeClientes } from "@/components/clientes/ListadoClientes";
import {
  aDatosDeCobro,
  aNumero,
  type BorradorDeCobro,
  COBRO_VACIO,
  CamposDeCobro,
} from "@/components/pedidos-presenciales/CamposDeCobro";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoCasilla, CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useCalculoDeVenta, useCatalogoDelMostrador, useRegistrarVenta } from "@/hooks/usePuntoDeVenta";
import { comoErrorDeApi, type ErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type { ClienteResumen } from "@/types/clientes";
import type {
  ComprobanteDeVenta as Comprobante,
  DatosDeVenta,
  ItemDeVenta,
  ProductoDelMostrador,
} from "@/types/punto-venta";
import { ComprobanteDeVenta, LineaDeCupon } from "./ComprobanteDeVenta";

const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-4xl px-5 py-2 text-sm font-semibold";

/** Minúsculas y sin tildes, para que "porcion" encuentre "Porción". */
function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Registrar Venta en Vidriera: elegir productos, (opcional) cliente y descuento, y cómo pagó. */
export function PuntoDeVenta() {
  const catalogo = useCatalogoDelMostrador();
  const [registrada, setRegistrada] = useState<Comprobante | null>(null);
  // Cambiar la clave vuelve a armar la venta vacía.
  const [venta, setVenta] = useState(0);

  return (
    <section aria-labelledby="titulo-pos" className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 id="titulo-pos" className="font-serif text-3xl">
            Punto de venta
          </h1>
          <p className="text-ink-soft">
            Registrá lo que se vende en el mostrador. El dinero lo recibís vos: el sistema deja asentada la venta.
          </p>
        </div>
        <Link href="/panel/ventas" className={`${ENLACE} border border-input bg-card hover:bg-secondary`}>
          Ver ventas registradas
        </Link>
      </header>

      {registrada ? (
        <div className="flex max-w-2xl flex-col gap-4">
          <Alerta tono="exito">La venta quedó registrada y el stock de vidriera se actualizó.</Alerta>
          <ComprobanteDeVenta venta={registrada} />
          <div>
            <Boton
              onClick={() => {
                setRegistrada(null);
                setVenta((n) => n + 1);
              }}
            >
              Nueva venta
            </Boton>
          </div>
        </div>
      ) : catalogo.isPending ? (
        <Cargando texto="Cargando los productos…" />
      ) : catalogo.isError ? (
        <EstadoError
          mensajes={comoErrorDeApi(catalogo.error).mensajes}
          alReintentar={() => void catalogo.refetch()}
        />
      ) : catalogo.data.productos.length === 0 ? (
        <EstadoVacio
          titulo="No hay productos de vidriera para vender"
          texto="Cuando el catálogo tenga productos activos de vidriera, van a aparecer acá."
        />
      ) : (
        <VentaEnCurso key={venta} productos={catalogo.data.productos} alRegistrar={setRegistrada} />
      )}
    </section>
  );
}

function VentaEnCurso({
  productos,
  alRegistrar,
}: {
  productos: ProductoDelMostrador[];
  alRegistrar: (venta: Comprobante) => void;
}) {
  const [lineas, setLineas] = useState<ItemDeVenta[]>([]);
  const [cliente, setCliente] = useState<ClienteResumen | null>(null);
  const [conDescuento, setConDescuento] = useState(false);
  const [porcentaje, setPorcentaje] = useState("");
  const [motivo, setMotivo] = useState("");
  const [conCupon, setConCupon] = useState(false);
  const [codigoCupon, setCodigoCupon] = useState("");
  const [cobro, setCobro] = useState<BorradorDeCobro>(COBRO_VACIO);
  const [errorAlRegistrar, setErrorAlRegistrar] = useState<ErrorDeApi | null>(null);
  const registrar = useRegistrarVenta();

  const base = useMemo<DatosDeVenta | null>(() => {
    if (lineas.length === 0) return null;
    return {
      items: lineas,
      ...(cliente ? { clienteId: cliente.id } : {}),
      ...(conDescuento ? { porcentajeDescuento: aNumero(porcentaje), motivoDescuento: motivo.trim() } : {}),
      ...(conCupon && codigoCupon.trim() !== "" ? { codigoCupon: codigoCupon.trim() } : {}),
    };
  }, [lineas, cliente, conDescuento, porcentaje, motivo, conCupon, codigoCupon]);

  const recibido = cobro.medioPago === "Efectivo" ? aNumero(cobro.montoRecibido) : undefined;
  const paraCalcular = useMemo(
    () => (base ? { ...base, ...(recibido !== undefined ? { montoRecibido: recibido } : {}) } : null),
    [base, recibido],
  );
  const { calculo, error, calculando } = useCalculoDeVenta(paraCalcular);

  // Los errores de la confirmación mandan sobre los de la vista previa.
  const errores = errorAlRegistrar ?? (error ? comoErrorDeApi(error) : null);
  const campo = (nombre: string) => errores?.errores[nombre]?.[0];
  const errorDeLinea = (indice: number) =>
    campo(`items.${indice}.cantidad`) ?? campo(`items.${indice}.modalidadId`);
  const camposConocidos = (nombre: string) =>
    /^items\.\d+\./.test(nombre) ||
    ["clienteId", "porcentajeDescuento", "motivoDescuento", "codigoCupon"].includes(nombre) ||
    nombre.startsWith("cobro.");
  const generales = errores
    ? [
        ...errores.erroresGenerales,
        ...Object.entries(errores.errores)
          .filter(([nombre]) => !camposConocidos(nombre))
          .flatMap(([, mensajes]) => mensajes),
      ]
    : [];

  const presentaciones = useMemo(() => {
    const mapa = new Map<string, { producto: string; presentacion: string; precio: number }>();
    for (const producto of productos) {
      for (const p of producto.presentaciones) {
        mapa.set(p.id, { producto: producto.nombre, presentacion: p.nombre, precio: p.precio });
      }
    }
    return mapa;
  }, [productos]);

  function cambiarLineas(cambiar: (actuales: ItemDeVenta[]) => ItemDeVenta[]) {
    setErrorAlRegistrar(null);
    setLineas(cambiar);
  }

  function agregar(modalidadId: string) {
    cambiarLineas((actuales) =>
      actuales.some((l) => l.modalidadId === modalidadId)
        ? actuales.map((l) => (l.modalidadId === modalidadId ? { ...l, cantidad: l.cantidad + 1 } : l))
        : [...actuales, { modalidadId, cantidad: 1 }],
    );
  }

  const faltaPorcentaje = conDescuento && aNumero(porcentaje) === undefined;
  const faltaCodigo = conCupon && codigoCupon.trim() === "";
  const puedeConfirmar =
    calculo !== undefined && !calculando && !error && cobro.medioPago !== "" && !faltaPorcentaje && !faltaCodigo;

  const [confirmando, setConfirmando] = useState(false);

  function confirmar() {
    // Se confirma desde el diálogo, que solo existe cuando ya hay venta y cálculo.
    setErrorAlRegistrar(null);
    registrar.mutate(
      { ...base!, totalInformado: calculo!.total, cobro: aDatosDeCobro(cobro) },
      {
        onSuccess: alRegistrar,
        // Si el servidor la rechaza, se cierra el diálogo para ver el error junto a su campo.
        onError: (e) => setErrorAlRegistrar(comoErrorDeApi(e)),
        onSettled: () => setConfirmando(false),
      },
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_26rem]">
      <ListaDeProductos productos={productos} alAgregar={agregar} deshabilitado={registrar.isPending} />

      <aside aria-labelledby="titulo-venta" className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 lg:self-start">
        <h2 id="titulo-venta" className="font-serif text-2xl">
          Venta en curso
        </h2>

        {lineas.length === 0 ? (
          <p className="text-ink-soft">Agregá productos desde la lista.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {lineas.map((linea, indice) => {
              const datos = presentaciones.get(linea.modalidadId);
              const subtotal = calculo?.lineas.find((l) => l.modalidadId === linea.modalidadId)?.subtotal;
              const errorLinea = errorDeLinea(indice);
              return (
                <li key={linea.modalidadId} className="flex flex-col gap-2 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p>
                      <span className="font-semibold">{datos?.producto}</span>{" "}
                      <span className="text-ink-soft">({datos?.presentacion})</span>
                    </p>
                    <p className="whitespace-nowrap font-semibold">
                      {subtotal !== undefined ? formatearPrecio(subtotal) : "—"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Boton
                      variante="secundario"
                      aria-label={`Quitar una unidad de ${datos?.producto}`}
                      disabled={linea.cantidad <= 1 || registrar.isPending}
                      onClick={() =>
                        cambiarLineas((actuales) =>
                          actuales.map((l, i) => (i === indice ? { ...l, cantidad: l.cantidad - 1 } : l)),
                        )
                      }
                    >
                      −
                    </Boton>
                    <input
                      type="number"
                      min={1}
                      inputMode="numeric"
                      aria-label={`Cantidad de ${datos?.producto} (${datos?.presentacion})`}
                      aria-invalid={errorLinea ? true : undefined}
                      value={linea.cantidad || ""}
                      disabled={registrar.isPending}
                      onChange={(e) =>
                        cambiarLineas((actuales) =>
                          actuales.map((l, i) =>
                            i === indice ? { ...l, cantidad: Math.trunc(Number(e.target.value)) || 0 } : l,
                          ),
                        )
                      }
                      className={`min-h-11 w-20 rounded-xl border bg-card px-3 text-center ${
                        errorLinea ? "border-error" : "border-input"
                      }`}
                    />
                    <Boton
                      variante="secundario"
                      aria-label={`Agregar una unidad de ${datos?.producto}`}
                      disabled={registrar.isPending}
                      onClick={() => agregar(linea.modalidadId)}
                    >
                      +
                    </Boton>
                    <Boton
                      variante="texto"
                      className="ml-auto"
                      disabled={registrar.isPending}
                      onClick={() => cambiarLineas((actuales) => actuales.filter((_, i) => i !== indice))}
                    >
                      Quitar
                    </Boton>
                  </div>
                  {errorLinea && (
                    <p role="alert" className="text-sm font-medium text-error">
                      {errorLinea}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <ClienteDeLaVenta
          cliente={cliente}
          error={campo("clienteId")}
          deshabilitado={registrar.isPending}
          alCambiar={(nuevo) => {
            setErrorAlRegistrar(null);
            setCliente(nuevo);
          }}
        />

        <div className="flex flex-col gap-3">
          <CampoCasilla
            etiqueta="Aplicar un descuento sobre el total"
            checked={conDescuento}
            disabled={registrar.isPending}
            onChange={(e) => {
              setErrorAlRegistrar(null);
              setConDescuento(e.target.checked);
              // El cupón y el descuento del mostrador no se suman: se usa uno u otro.
              if (e.target.checked) setConCupon(false);
            }}
          />
          {conDescuento && (
            <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
              <CampoTexto
                etiqueta="Porcentaje"
                inputMode="decimal"
                autoComplete="off"
                required
                value={porcentaje}
                disabled={registrar.isPending}
                error={campo("porcentajeDescuento") ?? (faltaPorcentaje && porcentaje !== "" ? "Revisá el porcentaje." : undefined)}
                onChange={(e) => {
                  setErrorAlRegistrar(null);
                  setPorcentaje(e.target.value);
                }}
              />
              <CampoTexto
                etiqueta="Motivo"
                autoComplete="off"
                required
                maxLength={200}
                placeholder="Por ejemplo: cliente frecuente"
                value={motivo}
                disabled={registrar.isPending}
                error={campo("motivoDescuento")}
                onChange={(e) => {
                  setErrorAlRegistrar(null);
                  setMotivo(e.target.value);
                }}
              />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <CampoCasilla
            etiqueta="El cliente trae un cupón de la campaña"
            checked={conCupon}
            disabled={registrar.isPending}
            onChange={(e) => {
              setErrorAlRegistrar(null);
              setConCupon(e.target.checked);
              if (e.target.checked) setConDescuento(false);
            }}
          />
          {conCupon && (
            <CampoTexto
              etiqueta="Código del cupón"
              autoComplete="off"
              required
              maxLength={20}
              placeholder="Por ejemplo: K7Q2MX9P"
              ayuda="Lo trae en el correo. El sistema reconoce al cliente y calcula el descuento."
              value={codigoCupon}
              disabled={registrar.isPending}
              error={campo("codigoCupon")}
              onChange={(e) => {
                setErrorAlRegistrar(null);
                setCodigoCupon(e.target.value.toUpperCase());
              }}
            />
          )}
        </div>

        <Totales calculo={calculo} calculando={calculando} hayLineas={lineas.length > 0} />

        <CamposDeCobro
          valor={cobro}
          deshabilitado={registrar.isPending}
          errores={{
            medioPago: campo("cobro.medioPago"),
            montoRecibido: campo("cobro.montoRecibido"),
            comprobante: campo("cobro.comprobante"),
          }}
          alCambiar={(cambios) => {
            setErrorAlRegistrar(null);
            setCobro((actual) => ({ ...actual, ...cambios }));
          }}
        />
        {calculo && cobro.medioPago === "Efectivo" && calculo.vuelto !== null && (
          <p className="flex justify-between rounded-xl bg-muted px-4 py-3 text-lg font-semibold">
            <span>Vuelto</span>
            <span>{formatearPrecio(calculo.vuelto)}</span>
          </p>
        )}
        {calculo && cobro.medioPago === "Efectivo" && calculo.montoFaltante !== null && (
          <Alerta tono="error">Faltan {formatearPrecio(calculo.montoFaltante)} para cubrir el total.</Alerta>
        )}

        {generales.length > 0 && <Alerta tono="error" mensajes={generales} />}

        <Boton anchoCompleto cargando={registrar.isPending} disabled={!puedeConfirmar} onClick={() => setConfirmando(true)}>
          Finalizar venta
        </Boton>
      </aside>

      {calculo && (
        <Dialogo
          abierto={confirmando}
          titulo="¿Confirmar venta?"
          alCerrar={() => setConfirmando(false)}
          bloqueado={registrar.isPending}
        >
          <ResumenDeVenta
            calculo={calculo}
            motivoDescuento={conDescuento ? motivo.trim() : ""}
            medioPago={cobro.medioPago}
          />
          <div className="flex flex-wrap justify-end gap-3">
            <Boton variante="secundario" onClick={() => setConfirmando(false)} disabled={registrar.isPending}>
              Volver
            </Boton>
            <Boton cargando={registrar.isPending} onClick={confirmar}>
              Confirmar venta
            </Boton>
          </div>
        </Dialogo>
      )}
    </div>
  );
}

/** Lo que se va a registrar, con los importes que calculó el servidor. */
function ResumenDeVenta({
  calculo,
  motivoDescuento,
  medioPago,
}: {
  calculo: NonNullable<ReturnType<typeof useCalculoDeVenta>["calculo"]>;
  motivoDescuento: string;
  medioPago: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-1">
        {calculo.lineas.map((linea) => (
          <li key={linea.modalidadId} className="flex justify-between gap-4">
            <span>
              {linea.cantidad} × {linea.producto} <span className="text-ink-soft">({linea.presentacion})</span>
            </span>
            <span className="whitespace-nowrap">{formatearPrecio(linea.subtotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-border pt-3">
        <dt className="text-ink-soft">Cliente</dt>
        <dd className="text-right">{calculo.cliente?.nombre ?? "Consumidor final"}</dd>
        {calculo.porcentajeDescuento !== null && (
          <>
            <dt className="text-ink-soft">
              Descuento {calculo.porcentajeDescuento}%{motivoDescuento ? ` (${motivoDescuento})` : ""}
            </dt>
            <dd className="text-right">− {formatearPrecio(calculo.montoDescuento)}</dd>
          </>
        )}
        {calculo.cupon && <LineaDeCupon cupon={calculo.cupon} />}
        <dt className="text-xl font-semibold">Total</dt>
        <dd className="text-right text-xl font-semibold">{formatearPrecio(calculo.total)}</dd>
        <dt className="text-ink-soft">Medio de pago</dt>
        <dd className="text-right">{medioPago}</dd>
        {medioPago === "Efectivo" && calculo.montoRecibido !== null && (
          <>
            <dt className="text-ink-soft">Dinero recibido</dt>
            <dd className="text-right">{formatearPrecio(calculo.montoRecibido)}</dd>
          </>
        )}
        {medioPago === "Efectivo" && calculo.vuelto !== null && (
          <>
            <dt className="font-semibold">Vuelto</dt>
            <dd className="text-right font-semibold">{formatearPrecio(calculo.vuelto)}</dd>
          </>
        )}
      </dl>
    </div>
  );
}

function ListaDeProductos({
  productos,
  alAgregar,
  deshabilitado,
}: {
  productos: ProductoDelMostrador[];
  alAgregar: (modalidadId: string) => void;
  deshabilitado: boolean;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const categorias = useMemo(() => {
    const mapa = new Map<string, string>();
    productos.forEach((p) => mapa.set(p.categoria.id, p.categoria.nombre));
    return [...mapa];
  }, [productos]);

  const texto = normalizar(busqueda.trim());
  const visibles = productos.filter(
    (p) => (!categoriaId || p.categoria.id === categoriaId) && (!texto || normalizar(p.nombre).includes(texto)),
  );

  return (
    <section aria-labelledby="titulo-productos" className="flex flex-col gap-4">
      <h2 id="titulo-productos" className="sr-only">
        Productos de vidriera
      </h2>
      <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
        <CampoTexto
          etiqueta="Buscar producto"
          type="search"
          value={busqueda}
          placeholder="Por ejemplo: chocotorta"
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <CampoSeleccion etiqueta="Categoría" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
          <option value="">Todas</option>
          {categorias.map(([id, nombre]) => (
            <option key={id} value={id}>
              {nombre}
            </option>
          ))}
        </CampoSeleccion>
      </div>

      {visibles.length === 0 ? (
        <EstadoVacio titulo="No hay productos con ese nombre" texto="Probá con otra palabra o elegí otra categoría." />
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
          {visibles.map((producto) => {
            const agotado = producto.unidadesDisponibles === 0;
            return (
              <li key={producto.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
                <div>
                  <p className="font-semibold">{producto.nombre}</p>
                  <p className={`text-sm ${agotado ? "font-semibold text-error" : "text-ink-soft"}`}>
                    {agotado ? "Sin stock" : `Quedan ${producto.unidadesDisponibles} (${producto.unidadBase})`}
                  </p>
                </div>
                <div className="mt-auto flex flex-col gap-2">
                  {producto.presentaciones.map((p) => (
                    <Boton
                      key={p.id}
                      variante="secundario"
                      className="w-full justify-between"
                      disabled={p.maximo === 0 || deshabilitado}
                      aria-label={`Agregar ${producto.nombre} (${p.nombre}) de ${formatearPrecio(p.precio)}`}
                      onClick={() => alAgregar(p.id)}
                    >
                      <span className="truncate">{p.nombre}</span>
                      <span className="font-bold text-terracotta-text">{formatearPrecio(p.precio)}</span>
                    </Boton>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ClienteDeLaVenta({
  cliente,
  error,
  deshabilitado,
  alCambiar,
}: {
  cliente: ClienteResumen | null;
  error?: string;
  deshabilitado: boolean;
  alCambiar: (cliente: ClienteResumen | null) => void;
}) {
  const [modo, setModo] = useState<"nada" | "buscando" | "registrando">("nada");

  if (modo === "registrando") {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-muted p-4">
        <p className="font-semibold">Registrar cliente</p>
        <FormularioCliente
          textoGuardar="Registrar y asociar"
          alCancelar={() => setModo("buscando")}
          alGuardar={(ficha) => {
            setModo("nada");
            alCambiar(ficha);
          }}
        />
      </div>
    );
  }
  if (modo === "buscando") {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-muted p-4">
        <BuscadorDeClientes
          alElegir={(elegido) => {
            setModo("nada");
            alCambiar(elegido);
          }}
          accionSinResultados={<Boton onClick={() => setModo("registrando")}>Registrar cliente nuevo</Boton>}
        />
        <div className="flex flex-wrap gap-3">
          <Boton variante="secundario" onClick={() => setModo("registrando")}>
            El cliente no está registrado
          </Boton>
          <Boton variante="texto" onClick={() => setModo("nada")}>
            Seguir como consumidor final
          </Boton>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted px-4 py-3">
        <p>
          <span className="text-sm text-ink-soft">Cliente: </span>
          <span className="font-semibold">
            {cliente ? `${cliente.nombre} ${cliente.apellido}` : "Consumidor final"}
          </span>
        </p>
        <div className="flex gap-2">
          {cliente && (
            <Boton variante="texto" disabled={deshabilitado} onClick={() => alCambiar(null)}>
              Quitar
            </Boton>
          )}
          <Boton variante="texto" disabled={deshabilitado} onClick={() => setModo("buscando")}>
            {cliente ? "Cambiar" : "Asociar cliente"}
          </Boton>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}

function Totales({
  calculo,
  calculando,
  hayLineas,
}: {
  calculo: ReturnType<typeof useCalculoDeVenta>["calculo"];
  calculando: boolean;
  hayLineas: boolean;
}) {
  if (!hayLineas) return null;
  return (
    <dl aria-busy={calculando} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-border pt-4">
      <dt className="text-ink-soft">Subtotal</dt>
      <dd className="text-right">{calculo ? formatearPrecio(calculo.subtotal) : "—"}</dd>
      {calculo && calculo.porcentajeDescuento !== null && (
        <>
          <dt className="text-ink-soft">Descuento {calculo.porcentajeDescuento}%</dt>
          <dd className="text-right">− {formatearPrecio(calculo.montoDescuento)}</dd>
        </>
      )}
      {calculo?.cupon && <LineaDeCupon cupon={calculo.cupon} />}
      <dt className="text-xl font-semibold">Total</dt>
      <dd className="text-right text-xl font-semibold">
        {calculando ? "Calculando…" : calculo ? formatearPrecio(calculo.total) : "—"}
      </dd>
    </dl>
  );
}

