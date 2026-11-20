import type { RondasCotizacionDatosService } from './rondas-cotizacion-datos.service';
import type { DataSource, EntityManager } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import type { Insumo } from '../insumos/entities/insumo.entity';
import type { InsumosService } from '../insumos/insumos.service';
import type { Proveedor } from './entities/proveedor.entity';
import { GestionProveedoresService } from './gestion-proveedores.service';
import type { ProveedoresService } from './proveedores.service';

function crearProveedor(cambios: Partial<Proveedor> = {}): Proveedor {
  return {
    id: 'p1',
    nombre: 'Molino',
    contacto: null,
    email: 'ventas@molino.com',
    telefono: '3751000001',
    observaciones: null,
    activo: true,
    ...cambios,
  };
}

const datosValidos = {
  nombre: 'Molino',
  email: 'Ventas@Molino.com',
  telefono: '3751000001',
};

describe('GestionProveedoresService', () => {
  let proveedores: jest.Mocked<
    Pick<
      ProveedoresService,
      | 'crear'
      | 'actualizar'
      | 'buscarPorId'
      | 'buscarPorNombre'
      | 'buscarPorEmail'
      | 'bloquear'
      | 'cambiarActivo'
    >
  >;
  let insumos: jest.Mocked<Pick<InsumosService, 'listarDeProveedor'>>;
  let servicio: GestionProveedoresService;
  const manager = {} as EntityManager;

  beforeEach(() => {
    proveedores = {
      crear: jest.fn().mockResolvedValue(crearProveedor()),
      actualizar: jest.fn().mockResolvedValue(undefined),
      buscarPorId: jest.fn().mockResolvedValue(crearProveedor()),
      buscarPorNombre: jest.fn().mockResolvedValue(null),
      buscarPorEmail: jest.fn().mockResolvedValue(null),
      bloquear: jest.fn().mockResolvedValue(crearProveedor()),
      cambiarActivo: jest.fn().mockResolvedValue(undefined),
    };
    insumos = { listarDeProveedor: jest.fn().mockResolvedValue([]) };
    const dataSource = {
      transaction: jest.fn((trabajo: (m: EntityManager) => unknown) =>
        trabajo(manager),
      ),
    } as unknown as DataSource;
    servicio = new GestionProveedoresService(
      dataSource,
      proveedores as unknown as ProveedoresService,
      insumos as unknown as InsumosService,
      {
        calificaciones: jest.fn().mockResolvedValue([]),
      } as unknown as RondasCotizacionDatosService,
    );
  });

  describe('registrar', () => {
    it('guarda el correo en minúscula y los opcionales vacíos como null', async () => {
      await servicio.registrar({ ...datosValidos, contacto: '' });
      expect(proveedores.crear).toHaveBeenCalledWith({
        nombre: 'Molino',
        contacto: null,
        email: 'ventas@molino.com',
        telefono: '3751000001',
        observaciones: null,
      });
    });

    it('no repite el nombre ni el correo de otro proveedor', async () => {
      proveedores.buscarPorNombre.mockResolvedValueOnce(
        crearProveedor({ id: 'otro' }),
      );
      await expect(servicio.registrar(datosValidos)).rejects.toMatchObject({
        campo: 'nombre',
      });

      proveedores.buscarPorEmail.mockResolvedValueOnce(
        crearProveedor({ id: 'otro' }),
      );
      const error = await servicio
        .registrar(datosValidos)
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ErrorDeCampo);
      expect((error as ErrorDeCampo).campo).toBe('email');
    });
  });

  describe('modificar', () => {
    it('puede conservar su propio nombre y correo', async () => {
      proveedores.buscarPorNombre.mockResolvedValue(crearProveedor());
      proveedores.buscarPorEmail.mockResolvedValue(crearProveedor());
      await servicio.modificar('p1', datosValidos);
      expect(proveedores.actualizar).toHaveBeenCalled();
    });

    it('no modifica un proveedor dado de baja', async () => {
      proveedores.buscarPorId.mockResolvedValue(
        crearProveedor({ activo: false }),
      );
      await expect(
        servicio.modificar('p1', datosValidos),
      ).rejects.toBeInstanceOf(ErrorDeNegocio);
    });
  });

  describe('darDeBaja', () => {
    const otro = { id: 'p2', activo: true };
    const este = { id: 'p1', activo: true };

    it('lo da de baja si cada insumo activo que vende tiene otro proveedor activo', async () => {
      insumos.listarDeProveedor.mockResolvedValue([
        { id: 'i1', nombre: 'Harina', activo: false, proveedores: [este] },
        { id: 'i2', nombre: 'Azúcar', activo: true, proveedores: [este, otro] },
      ] as unknown as Insumo[]);
      await servicio.darDeBaja('p1');
      expect(proveedores.cambiarActivo).toHaveBeenCalledWith(
        'p1',
        false,
        manager,
      );
    });

    it('lo bloquea e indica los insumos activos que se quedarían sin proveedor activo', async () => {
      insumos.listarDeProveedor.mockResolvedValue([
        { id: 'i1', nombre: 'Harina', activo: true, proveedores: [este] },
        {
          id: 'i2',
          nombre: 'Azúcar',
          activo: true,
          proveedores: [este, { id: 'p3', activo: false }],
        },
        { id: 'i3', nombre: 'Cacao', activo: true, proveedores: [este, otro] },
      ] as unknown as Insumo[]);
      await expect(servicio.darDeBaja('p1')).rejects.toMatchObject({
        mensaje: expect.stringContaining('Harina, Azúcar') as string,
      });
      expect(proveedores.cambiarActivo).not.toHaveBeenCalled();
    });

    it('no lo da de baja dos veces', async () => {
      proveedores.bloquear.mockResolvedValue(crearProveedor({ activo: false }));
      await expect(servicio.darDeBaja('p1')).rejects.toBeInstanceOf(
        ErrorDeNegocio,
      );
    });
  });

  describe('reactivar', () => {
    it('lo vuelve a activar', async () => {
      proveedores.bloquear.mockResolvedValue(crearProveedor({ activo: false }));
      await servicio.reactivar('p1');
      expect(proveedores.cambiarActivo).toHaveBeenCalledWith(
        'p1',
        true,
        manager,
      );
    });

    it('no reactiva un proveedor activo', async () => {
      await expect(servicio.reactivar('p1')).rejects.toBeInstanceOf(
        ErrorDeNegocio,
      );
    });
  });
});
