import { instanteLocal } from '../../../common/utils/fechas';
import type { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import type { ClientesService } from '../../clientes/clientes.service';
import type { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { OpcionesTortaService } from '../../reportes-automatizaciones/configuracion/opciones-torta.service';
import type { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import type { EstimarSolicitudDto } from './dto/estimar-solicitud.dto';
import { aclaracionDeFechas, SolicitudesService } from './solicitudes.service';

/** Viernes 20/11/2026 a las 10:00. */
const AHORA = instanteLocal('2026-11-20', '10:00');

const config = {
  anticipacionMinimaTortaDias: 4,
  anticipacionMinimaMesaDulceDias: 15,
  anticipacionMinimaTortaMesaDulceDias: 20,
  anticipacionMaximaDias: 30,
  porcentajeSenaDefecto: 50,
  plazoRespuestaDias: 2,
  plazoCancelacionTortaHoras: 24,
  plazoCancelacionMesaDulceDias: 4,
  plazoCancelacionTortaMesaDulceDias: 7,
  costoManoObraHora: 100,
  montoFijoCubiertaCrema: 500,
  montoFijoCubiertaPastaAzucar: 800,
  horasManoObraPorKiloCrema: 1,
  horasManoObraPorKiloPastaAzucar: 2,
};

const alfajor = {
  id: 'alfajor',
  nombre: 'Alfajor',
  descripcion: null,
  imagenes: ['/alfajor.jpg'],
  modalidades: [{ id: 'm-a', precioVenta: 120, unidadesBase: 12 }],
};
const muffin = { ...alfajor, id: 'muffin', nombre: 'Muffin', imagenes: [] };

const torta = (datos: object = {}) =>
  ({
    tipoPedido: 'Torta',
    cubierta: 'Crema',
    pisos: [{ pesoKg: 2 }],
    ...datos,
  }) as unknown as EstimarSolicitudDto;
const mesa = (items: object[]) =>
  ({ tipoPedido: 'MesaDulce', items }) as unknown as EstimarSolicitudDto;

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);

describe('SolicitudesService', () => {
  let usuarios: { buscarPorId: jest.Mock };
  let clientes: { buscarPorPersonaId: jest.Mock };
  let productos: Record<string, jest.Mock>;
  let almacenamiento: { guardar: jest.Mock; urlFirmada: jest.Mock };
  let configuracion: Record<string, jest.Mock>;
  let servicio: SolicitudesService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    usuarios = {
      buscarPorId: jest.fn().mockResolvedValue({ persona: { id: 'per' } }),
    };
    clientes = {
      buscarPorPersonaId: jest
        .fn()
        .mockResolvedValue({ id: 'c1', estado: 'Activo' }),
    };
    productos = {
      listarDeMesaDulce: jest.fn().mockResolvedValue([muffin, alfajor]),
      buscarPresentacionPorNombre: jest
        .fn()
        .mockResolvedValue({ precioVenta: 1000 }),
    };
    almacenamiento = {
      guardar: jest.fn(),
      urlFirmada: jest.fn().mockResolvedValue('https://x.test/imagen'),
    };
    configuracion = {
      obtener: jest.fn().mockResolvedValue(config),
      horariosDeAtencion: jest.fn().mockResolvedValue(
        [1, 2, 3, 4, 5, 6].map((diaSemana) => ({
          diaSemana,
          horaDesde: '08:00',
          horaHasta: '12:00',
        })),
      ),
      periodosNoLaborablesDesde: jest.fn().mockResolvedValue([]),
    };
    servicio = new SolicitudesService(
      usuarios as unknown as UsuariosService,
      clientes as unknown as ClientesService,
      productos as unknown as ProductosService,
      configuracion as unknown as ConfiguracionService,
      almacenamiento as unknown as AlmacenamientoService,
      {
        activas: jest.fn().mockResolvedValue(['Vainilla']),
      } as unknown as OpcionesTortaService,
    );
  });

  afterEach(() => jest.useRealTimers());

  it('arma las opciones con precios, sabores y reglas vigentes', async () => {
    const opciones = await servicio.opciones();

    expect(opciones.tipos.map((t) => t.anticipacionDias)).toEqual([4, 15, 20]);
    expect(opciones.cubiertas[0].precioPorKilo).toBe(1000);
    expect(opciones.sabores).toEqual([
      { valor: 'Vainilla', etiqueta: 'Vainilla' },
    ]);
    expect(opciones.mesaDulce.map((p) => p.imagen)).toEqual([
      null,
      '/alfajor.jpg',
    ]);
    expect(opciones.mesaDulce[0]).toMatchObject({
      precioDocena: 120,
      precioUnidad: 10,
    });
    expect(opciones.reglas.porcentajeSena).toBe(50);
  });

  it('sin precio de cubierta cargado lo informa vacío', async () => {
    productos.buscarPresentacionPorNombre.mockResolvedValue(null);

    const opciones = await servicio.opciones();

    expect(opciones.cubiertas.map((c) => c.precioPorKilo)).toEqual([
      null,
      null,
    ]);
  });

  describe('fechas de retiro', () => {
    it('ofrece desde la anticipación mínima hasta la máxima', async () => {
      const horarios = await servicio.horariosDeRetiro('Torta');

      expect(horarios).toMatchObject({
        anticipacionDias: 4,
        fechaMinima: '2026-11-24',
      });
      expect(horarios.aclaracion).toContain('podés elegir desde el');
    });

    it('sin días de atención lo explica', async () => {
      configuracion.horariosDeAtencion.mockResolvedValue([]);

      const horarios = await servicio.horariosDeRetiro('MesaDulce');

      expect(horarios.fechaMinima).toBeNull();
      expect(horarios.fechaMaxima).toBeNull();
      expect(horarios.aclaracion).toContain('no hay días en que atendamos');
    });

    it('en la aclaración, un solo día va en singular', () => {
      expect(
        aclaracionDeFechas('TortaConMesaDulce', 1, 1, null, null),
      ).toContain('al menos 1 día y hasta 1 día');
    });

    const validar = (datos: object) =>
      servicio.validarRetiro(
        {
          tipoPedido: 'Torta',
          fecha: '2026-11-24',
          hora: '09:00',
          ...datos,
        } as never,
        config as never,
      );

    it('acepta un día y una hora de atención', async () => {
      await expect(validar({})).resolves.toEqual(
        instanteLocal('2026-11-24', '09:00'),
      );
    });

    it.each([
      [{ fecha: '2026-11-21' }, 'fecha', 'anticipación requerido.'],
      [
        { tipoPedido: 'MesaDulce', fecha: '2026-11-24' },
        'fecha',
        'para una mesa dulce',
      ],
      [{ fecha: '2027-03-01' }, 'fecha', ''],
      [{ fecha: '2026-11-29' }, 'fecha', 'Elegí un día en que atendemos'],
      [{ hora: '15:00' }, 'hora', 'horario de atención'],
    ])('rechaza %j', async (datos, campo, mensaje) => {
      await expect(validar(datos)).rejects.toMatchObject({
        campo,
        mensaje: expect.stringContaining(mensaje),
      });
    });
  });

  it('revisa el armado de la torta', () => {
    expect(
      servicio.revisarArmado({ pisos: [{ pesoKg: 1 }, { pesoKg: 3 }] }).errores,
    ).not.toEqual({});
  });

  describe('precio', () => {
    it('calcula la torta con la tarifa de la cubierta', async () => {
      const vista = await servicio.estimar(torta());

      expect(vista).toMatchObject({
        pesoTotalKg: 2,
        precioBaseTorta: 2000,
        totalTorta: 2700,
        totalEstimado: 2700,
        senaEstimada: 1350,
        saldoEstimado: 1350,
        subtotalMesaDulce: null,
      });
    });

    it('calcula la mesa dulce, ordenada por nombre', async () => {
      const vista = await servicio.estimar(
        mesa([
          { productoId: 'muffin', cantidad: 6 },
          { productoId: 'alfajor', cantidad: 12 },
        ]),
      );

      expect(vista.items.map((i) => i.nombre)).toEqual(['Alfajor', 'Muffin']);
      expect(vista).toMatchObject({
        subtotalMesaDulce: 180,
        totalEstimado: 180,
        totalTorta: null,
      });
    });

    it('sin cubierta elegida todavía no hay total', async () => {
      const estimacion = await servicio.calcular(
        torta({ cubierta: undefined, pisos: undefined }),
        config as never,
        false,
      );

      expect(estimacion.tarifa).toBeNull();
      expect(estimacion.vista).toMatchObject({
        totalEstimado: null,
        senaEstimada: null,
        saldoEstimado: null,
      });
    });

    it('sin precio de la cubierta no se puede estimar', async () => {
      productos.buscarPresentacionPorNombre.mockResolvedValue(null);

      await expect(servicio.estimar(torta())).rejects.toMatchObject({
        mensaje: expect.stringContaining('no podemos calcular el precio'),
      });
      await expect(
        servicio.calcular(torta(), config as never, false),
      ).resolves.toMatchObject({ tarifa: null });
    });

    it('una mesa dulce sin productos queda sin subtotal', async () => {
      const estimacion = await servicio.calcular(
        mesa(undefined as never),
        config as never,
        true,
      );

      expect(estimacion.vista.subtotalMesaDulce).toBeNull();
    });

    it.each([
      [
        [
          { productoId: 'alfajor', cantidad: 6 },
          { productoId: 'alfajor', cantidad: 6 },
        ],
        'una sola vez',
      ],
      [[{ productoId: 'otro', cantidad: 6 }], 'ya no está disponible'],
    ])('rechaza los productos %j', async (items, mensaje) => {
      await expect(servicio.estimar(mesa(items))).rejects.toMatchObject({
        campo: 'items',
        mensaje: expect.stringContaining(mensaje),
      });
    });

    it('el presupuesto incluye el desglose de la torta', async () => {
      const presupuesto = await servicio.presupuesto(torta(), config as never);

      expect(presupuesto.desglose).toMatchObject({
        montoFijoCubiertaAplicado: 500,
        horasManoObra: 2,
      });
      expect(presupuesto.precios).toMatchObject({ total: 2700, sena: 1350 });
    });

    it('el presupuesto de una mesa dulce no tiene desglose', async () => {
      const presupuesto = await servicio.presupuesto(
        mesa([{ productoId: 'alfajor', cantidad: 6 }]),
        config as never,
      );

      expect(presupuesto.desglose).toBeNull();
    });

    it.each([
      [torta({ items: [{}] }), 'items'],
      [{ tipoPedido: 'MesaDulce', cubierta: 'Crema' }, 'pisos'],
      [{ tipoPedido: 'MesaDulce', pisos: [{}] }, 'pisos'],
    ])('no mezcla lo que no corresponde en %j', async (datos, campo) => {
      await expect(
        servicio.estimar(datos as EstimarSolicitudDto),
      ).rejects.toMatchObject({ campo });
    });
  });

  describe('imágenes de referencia', () => {
    const subir = (archivo: object | undefined) =>
      servicio.subirImagen('u1', archivo as never);

    it('guarda la imagen con un nombre puesto por el servidor', async () => {
      const imagen = await subir({ buffer: PNG, size: PNG.length });

      expect(imagen.ruta).toMatch(/^solicitudes\/c1\/.+\.png$/);
      expect(imagen.url).toBe('https://x.test/imagen');
      expect(almacenamiento.guardar).toHaveBeenCalledWith(
        imagen.ruta,
        PNG,
        'image/png',
      );
    });

    it.each([
      [undefined, 'Elegí una imagen'],
      [{ size: 0 }, 'Elegí una imagen'],
      [{ size: 6 * 1024 * 1024 }, 'supera los 5 MB'],
      [{ size: 3, buffer: Buffer.from('abc') }, 'JPG, PNG o WebP'],
    ])('rechaza el archivo %j', async (archivo, mensaje) => {
      await expect(subir(archivo)).rejects.toMatchObject({
        campo: 'imagen',
        mensaje: expect.stringContaining(mensaje),
      });
    });

    it.each([
      [
        'sin usuario',
        () => usuarios.buscarPorId.mockResolvedValue(null),
        'Solo los clientes',
      ],
      [
        'sin cliente',
        () => clientes.buscarPorPersonaId.mockResolvedValue(null),
        'Solo los clientes',
      ],
      [
        'inactivo',
        () =>
          clientes.buscarPorPersonaId.mockResolvedValue({ estado: 'Inactivo' }),
        'no está activa',
      ],
    ])('no deja subir a quien está %s', async (_caso, preparar, mensaje) => {
      preparar();

      await expect(subir(undefined)).rejects.toMatchObject({
        mensaje: expect.stringContaining(mensaje),
      });
    });

    it('acepta solo las imágenes propias, sin repetir', () => {
      expect(
        servicio.validarImagenes(['solicitudes/c1/a.png'], 'c1'),
      ).toHaveLength(1);
      for (const rutas of [
        ['solicitudes/otro/a.png'],
        ['solicitudes/c1/../a.png'],
        ['solicitudes/c1/'],
        ['solicitudes/c1/a.png', 'solicitudes/c1/a.png'],
      ]) {
        expect(() => servicio.validarImagenes(rutas, 'c1')).toThrow();
      }
    });
  });
});
