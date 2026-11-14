import type { SolicitudCotizacion } from '../../inventario-catalogo/proveedores/entities/solicitud-cotizacion.entity';
import { estadoDelStock } from './reporte-stock.calculos';
import { agruparPorProveedor, deSolicitud } from './reporte-stock.service';

describe('Reporte de stock: estado de cada insumo', () => {
  it('sin stock está agotado, aunque no tenga mínimo', () => {
    expect(estadoDelStock(0, 2)).toBe('Agotado');
    expect(estadoDelStock(0, null)).toBe('Agotado');
  });

  it('por debajo del mínimo está crítico', () => {
    expect(estadoDelStock(1.5, 2)).toBe('Critico');
  });

  it('justo en el mínimo todavía está normal', () => {
    expect(estadoDelStock(2, 2)).toBe('Normal');
  });

  it('sin mínimo configurado y con stock está normal', () => {
    expect(estadoDelStock(5, null)).toBe('Normal');
  });
});

describe('Reporte de stock: agrupación por proveedor', () => {
  it('ordena los proveedores y deja al final los insumos sin proveedor', () => {
    const lista = [
      { nombre: 'Azúcar', proveedor: 'Molino Sur' },
      { nombre: 'Cajas', proveedor: null },
      { nombre: 'Harina', proveedor: 'Distribuidora Alba' },
      { nombre: 'Manteca', proveedor: 'Molino Sur' },
    ];

    const grupos = agruparPorProveedor(lista, (i) => i.proveedor);

    expect(grupos.map(([p, items]) => [p, items.map((i) => i.nombre)])).toEqual(
      [
        ['Distribuidora Alba', ['Harina']],
        ['Molino Sur', ['Azúcar', 'Manteca']],
        ['Sin proveedor principal', ['Cajas']],
      ],
    );
  });
});

describe('Historial de cotizaciones: cada solicitud', () => {
  it('resume los insumos con su cantidad y muestra el estado legible', () => {
    const solicitud = {
      id: 's1',
      numeroSdc: 7,
      fechaEnvio: new Date('2026-11-13T13:30:00Z'),
      estado: 'ErrorEnvio',
      proveedor: { nombre: 'Molino Sur' },
      detalles: [
        {
          cantidadSolicitada: 12.5,
          insumo: { nombre: 'Harina 0000', unidadMedida: { sigla: 'kg' } },
        },
      ],
    } as unknown as SolicitudCotizacion;

    expect(deSolicitud(solicitud)).toEqual({
      id: 's1',
      numero: 7,
      fechaEnvio: '2026-11-13T13:30:00.000Z',
      proveedor: 'Molino Sur',
      insumos: ['Harina 0000 (12,5 kg)'],
      estado: 'ErrorEnvio',
      estadoEtiqueta: 'Error de envío',
    });
  });
});
