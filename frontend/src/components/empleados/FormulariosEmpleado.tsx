"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm, useFormContext } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoContrasena, CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { ConfirmarAccion, ResumenDeCambios, ResumenDeDatos } from "@/components/ui/ConfirmarAccion";
import { useCrearEmpleado, useModificarEmpleado } from "@/hooks/useEmpleados";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type { EmpleadoFicha, RolDelPanel } from "@/types/empleados";

const FORMATO_DE_CORREO = /^\S+@\S+\.\S+$/;

interface ValoresBasicos {
  nombre: string;
  apellido: string;
  email: string;
  rol: RolDelPanel;
}

interface ValoresDeAlta extends ValoresBasicos {
  contrasenaProvisoria: string;
}

const CAMPOS_BASICOS = ["nombre", "apellido", "email", "rol"] as const;
const CAMPOS_DE_ALTA = [...CAMPOS_BASICOS, "contrasenaProvisoria"] as const;

/** Los datos que se cargan en el alta y que después se pueden editar. */
function CamposBasicos({ rolBloqueado }: { rolBloqueado?: string | null }) {
  const {
    register,
    formState: { errors },
  } = useFormContext<ValoresBasicos>();

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          etiqueta="Nombre"
          autoComplete="off"
          required
          error={errors.nombre?.message}
          {...register("nombre", { required: "Ingresá el nombre." })}
        />
        <CampoTexto
          etiqueta="Apellido"
          autoComplete="off"
          required
          error={errors.apellido?.message}
          {...register("apellido", { required: "Ingresá el apellido." })}
        />
      </div>
      <CampoTexto
        etiqueta="Correo electrónico"
        type="email"
        autoComplete="off"
        required
        error={errors.email?.message}
        {...register("email", {
          required: "Ingresá el correo electrónico.",
          pattern: { value: FORMATO_DE_CORREO, message: "Ingresá un correo electrónico válido." },
        })}
      />
      <CampoSeleccion
        etiqueta="Rol"
        required
        disabled={Boolean(rolBloqueado)}
        ayuda={rolBloqueado ?? "El Administrador tiene acceso total; el Empleado, solo a las tareas diarias."}
        error={errors.rol?.message}
        {...register("rol", { required: "Elegí un rol." })}
      >
        <option value="Empleado">Empleado</option>
        <option value="Administrador">Administrador</option>
      </CampoSeleccion>
    </>
  );
}

/** Alta de una cuenta del personal, con su contraseña provisoria. */
export function FormularioNuevoEmpleado() {
  const router = useRouter();
  const [generales, setGenerales] = useState<string[]>([]);
  const formulario = useForm<ValoresDeAlta>({ defaultValues: { rol: "Empleado" } });
  const crear = useCrearEmpleado();
  const [porGuardar, setPorGuardar] = useState<ValoresDeAlta | null>(null);

  function guardar(valores: ValoresDeAlta) {
    crear.mutate(valores, {
      onSuccess: (ficha) => router.push(`/panel/empleados/${ficha.id}?alta=1`),
      onError: (error) => {
        setPorGuardar(null);
        setGenerales(aplicarErroresDelServidor(error, formulario.setError, CAMPOS_DE_ALTA));
      },
    });
  }

  return (
    <FormProvider {...formulario}>
      <form
        noValidate
        className="flex max-w-xl flex-col gap-4"
        onSubmit={formulario.handleSubmit((valores) => {
          setGenerales([]);
          setPorGuardar(valores);
        })}
      >
        <Alerta tono="error" mensajes={generales} />
        <CamposBasicos />
        <CampoContrasena
          etiqueta="Contraseña provisoria"
          autoComplete="new-password"
          required
          ayuda="Al menos 8 caracteres, con al menos una letra y un número. Comunicásela al empleado: se le va a pedir que la cambie en su primer ingreso."
          error={formulario.formState.errors.contrasenaProvisoria?.message}
          {...formulario.register("contrasenaProvisoria", {
            required: "Ingresá una contraseña provisoria.",
          })}
        />
        <div className="flex gap-3">
          <Boton type="submit" cargando={crear.isPending}>
            Guardar cuenta
          </Boton>
          <Boton variante="secundario" onClick={() => router.push("/panel/empleados")} disabled={crear.isPending}>
            Cancelar
          </Boton>
        </div>
        <ConfirmarAccion
          abierto={porGuardar !== null}
          titulo="¿Crear la cuenta?"
          textoConfirmar="Sí, crear cuenta"
          cargando={crear.isPending}
          alConfirmar={() => porGuardar && guardar(porGuardar)}
          alCancelar={() => setPorGuardar(null)}
        >
          {porGuardar && (
            <>
              <ResumenDeDatos
                filas={[
                  ["Nombre", `${porGuardar.nombre.trim()} ${porGuardar.apellido.trim()}`],
                  ["Correo", porGuardar.email.trim()],
                  ["Rol", porGuardar.rol],
                ]}
              />
              <p className="text-sm text-ink-soft">
                Va a poder ingresar al panel con la contraseña provisoria y se le va a pedir que la cambie.
              </p>
            </>
          )}
        </ConfirmarAccion>
      </form>
    </FormProvider>
  );
}

interface PropsEdicion {
  ficha: EmpleadoFicha;
  alGuardar: () => void;
  alCancelar: () => void;
}

/** Edición de los datos de una cuenta. El cambio de rol lo permite o no el servidor. */
export function FormularioEditarEmpleado({ ficha, alGuardar, alCancelar }: PropsEdicion) {
  const [generales, setGenerales] = useState<string[]>([]);
  const formulario = useForm<ValoresBasicos>({
    defaultValues: {
      nombre: ficha.nombre,
      apellido: ficha.apellido,
      email: ficha.email ?? "",
      rol: ficha.rol as RolDelPanel,
    },
  });
  const modificar = useModificarEmpleado(ficha.id);
  const rolBloqueado = ficha.restricciones.cambiarRol;
  const [porGuardar, setPorGuardar] = useState<ValoresBasicos | null>(null);

  function guardar({ nombre, apellido, email, rol }: ValoresBasicos) {
    modificar.mutate(
      { nombre, apellido, email, ...(rolBloqueado ? {} : { rol }) },
      {
        onSuccess: alGuardar,
        onError: (error) => {
          setPorGuardar(null);
          setGenerales(aplicarErroresDelServidor(error, formulario.setError, CAMPOS_BASICOS));
        },
      },
    );
  }

  return (
    <FormProvider {...formulario}>
      <form
        noValidate
        className="flex max-w-xl flex-col gap-4"
        onSubmit={formulario.handleSubmit((valores) => {
          setGenerales([]);
          setPorGuardar(valores);
        })}
      >
        <Alerta tono="error" mensajes={generales} />
        <CamposBasicos rolBloqueado={rolBloqueado} />
        <div className="flex gap-3">
          <Boton type="submit" cargando={modificar.isPending}>
            Guardar cambios
          </Boton>
          <Boton variante="secundario" onClick={alCancelar} disabled={modificar.isPending}>
            Cancelar
          </Boton>
        </div>
        <ConfirmarAccion
          abierto={porGuardar !== null}
          titulo={`¿Guardar los cambios de ${ficha.nombre} ${ficha.apellido}?`}
          textoConfirmar="Sí, guardar cambios"
          cargando={modificar.isPending}
          alConfirmar={() => porGuardar && guardar(porGuardar)}
          alCancelar={() => setPorGuardar(null)}
        >
          {porGuardar && (
            <ResumenDeCambios
              filas={[
                ["Nombre", ficha.nombre, porGuardar.nombre.trim()],
                ["Apellido", ficha.apellido, porGuardar.apellido.trim()],
                ["Correo", ficha.email ?? "", porGuardar.email.trim()],
                ["Rol", ficha.rol, rolBloqueado ? ficha.rol : porGuardar.rol],
              ]}
            />
          )}
        </ConfirmarAccion>
      </form>
    </FormProvider>
  );
}
