import { StreamableFile } from '@nestjs/common';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { CierreCajaController } from './cierre-caja.controller';
import type { CierreCajaService } from './cierre-caja.service';

describe('CierreCajaController', () => {
  const servicio = {
    hoy: jest.fn().mockResolvedValue('estado'),
    confirmar: jest.fn().mockResolvedValue('cierre'),
    pdfDelCierre: jest.fn().mockResolvedValue({
      archivo: Buffer.from('%PDF-'),
      nombre: 'cierre-de-caja-2026-11-20.pdf',
    }),
  };
  const controlador = new CierreCajaController(
    servicio as unknown as CierreCajaService,
  );

  it('delega la caja de hoy', async () => {
    await expect(controlador.hoy()).resolves.toBe('estado');
  });

  it('confirma el cierre a nombre de quien está conectado', async () => {
    await expect(
      controlador.confirmar({ id: 'u1' } as UsuarioAutenticado),
    ).resolves.toBe('cierre');
    expect(servicio.confirmar).toHaveBeenCalledWith('u1');
  });

  it('entrega el comprobante como PDF descargable', async () => {
    const archivo = await controlador.pdf('c1');

    expect(archivo).toBeInstanceOf(StreamableFile);
    expect(archivo.getHeaders()).toMatchObject({
      type: 'application/pdf',
      disposition: 'attachment; filename="cierre-de-caja-2026-11-20.pdf"',
    });
  });
});
