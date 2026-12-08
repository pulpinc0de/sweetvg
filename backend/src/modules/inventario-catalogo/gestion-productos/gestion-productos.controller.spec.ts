import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { CategoriasService } from '../productos/categorias.service';
import type { ActualizacionPreciosService } from './actualizacion-precios.service';
import { CategoriasController } from './categorias.controller';
import type { CubiertasService } from './cubiertas.service';
import { ActualizarPreciosDto } from './dto/actualizar-precios.dto';
import { BuscarProductosDto } from './dto/buscar-productos.dto';
import { CambiarPrecioCubiertaDto } from './dto/cambiar-precio-cubierta.dto';
import { CrearCategoriaDto, ModificarCategoriaDto } from './dto/categoria.dto';
import { DefinicionProductoDto } from './dto/definicion-producto.dto';
import { DesactivarProductoDto } from './dto/desactivar-producto.dto';
import { QuitarImagenDto } from './dto/quitar-imagen.dto';
import type { EstadoProductosService } from './estado-productos.service';
import { GestionProductosController } from './gestion-productos.controller';
import type { GestionProductosService } from './gestion-productos.service';
import type { ImagenesProductoService } from './imagenes-producto.service';
import { validarDefinicion } from './validar-definicion';

const usuario = { id: 'u1' } as never;
const nada = {} as never;

describe('Controladores del catálogo', () => {
  const gestion = {
    buscar: jest.fn(),
    opciones: jest.fn(),
    calcular: jest.fn(),
    registrar: jest.fn(),
    ficha: jest.fn(),
    modificar: jest.fn(),
  };
  const cubiertas = { listar: jest.fn(), cambiarPrecio: jest.fn() };
  const estado = { desactivar: jest.fn(), reactivar: jest.fn() };
  const imagenes = { agregar: jest.fn(), quitar: jest.fn() };
  const actualizacion = { vistaPrevia: jest.fn(), confirmar: jest.fn() };
  const controlador = new GestionProductosController(
    gestion as unknown as GestionProductosService,
    cubiertas as unknown as CubiertasService,
    estado as unknown as EstadoProductosService,
    imagenes as unknown as ImagenesProductoService,
    actualizacion as unknown as ActualizacionPreciosService,
  );

  it('delega cada pedido en el servicio que corresponde', async () => {
    await controlador.vistaPreviaDePrecios(nada);
    await controlador.actualizarPrecios(nada, usuario);
    await controlador.preciosDeCubiertas();
    await controlador.cambiarPrecioDeCubierta(
      'Crema',
      { precioPorKilo: 5 },
      usuario,
    );
    await controlador.buscar(nada);
    await controlador.opciones();
    await controlador.calcular(nada);
    await controlador.registrar(nada, usuario);
    await controlador.ficha('p1');
    await controlador.modificar('p1', nada, usuario);
    await controlador.desactivar('p1', { confirmar: true });
    await controlador.reactivar('p1', usuario);
    await controlador.agregarImagen('p1', undefined);
    await controlador.quitarImagen('p1', { ruta: 'a' });

    expect(cubiertas.cambiarPrecio).toHaveBeenCalledWith('Crema', 5, 'u1');
    expect(estado.reactivar).toHaveBeenCalledWith('p1', 'u1');
    expect(imagenes.quitar).toHaveBeenCalledWith('p1', 'a');
    expect(gestion.ficha).toHaveBeenCalledTimes(5);
  });

  it('rechaza una cubierta que no existe', () => {
    expect(() =>
      controlador.cambiarPrecioDeCubierta('x', { precioPorKilo: 5 }, usuario),
    ).toThrow();
  });

  it('las categorías delegan en su servicio', async () => {
    const servicio = {
      listar: jest.fn(),
      crear: jest.fn(),
      modificar: jest.fn(),
    };
    const categorias = new CategoriasController(
      servicio as unknown as CategoriasService,
    );

    await categorias.listar();
    await categorias.crear(nada);
    await categorias.modificar('c1', nada);

    expect(servicio.modificar).toHaveBeenCalledWith('c1', nada);
  });
});

describe('Datos de entrada del catálogo', () => {
  it.each([
    [ActualizarPreciosDto, { porcentaje: 0 }, ['porcentaje']],
    [BuscarProductosDto, { pagina: '0', limite: '0' }, ['pagina', 'limite']],
    [CambiarPrecioCubiertaDto, { precioPorKilo: 0 }, ['precioPorKilo']],
    [CrearCategoriaDto, { nombre: '' }, ['nombre']],
    [ModificarCategoriaDto, { nombre: '' }, ['nombre']],
    [DesactivarProductoDto, {}, ['confirmar']],
    [QuitarImagenDto, { ruta: '' }, ['ruta']],
    [
      DefinicionProductoDto,
      {
        nombre: ' x ',
        presentaciones: [{}],
        escalas: [{ insumos: [{}] }],
        componentes: [{}],
        insumosAdicionales: [{}],
      },
      ['presentaciones', 'escalas', 'componentes', 'insumosAdicionales'],
    ],
  ])('%p rechaza %j', async (clase: new () => object, datos, campos) => {
    const errores = await validate(plainToInstance(clase, datos));

    expect(errores.map((e) => e.property)).toEqual(
      expect.arrayContaining(campos),
    );
  });
});

describe('Reglas de la definición de un producto', () => {
  const contexto = {
    insumos: new Map(),
    unidades: new Map<string, string>(),
    productos: new Map(),
  };
  const validar = (datos: object) =>
    Object.keys(
      validarDefinicion(
        {
          vendeEnVidriera: true,
          vendeEnMesaDulce: false,
          presentaciones: [{ nombre: 'U', unidadesBase: 1 }],
          ...datos,
        } as unknown as DefinicionProductoDto,
        contexto,
        false,
      ),
    );
  const escala = (unidadesRinde: number, esReferencia = false) => ({
    unidadesRinde,
    esReferencia,
    insumos: [],
  });
  const mesaDulce = (datos: object) => ({
    tipoProducto: 'Elaborado',
    vendeEnMesaDulce: true,
    presentaciones: [{ nombre: 'Docena', unidadesBase: 12 }],
    ...datos,
  });

  it.each([
    [{ tipoProducto: 'Elaborado', componentes: [{}] }, 'componentes'],
    [{ tipoProducto: 'Elaborado' }, 'escalas'],
    [{ tipoProducto: 'Compuesto', escalas: [escala(1)] }, 'escalas'],
    [{ tipoProducto: 'Compuesto' }, 'componentes'],
    [
      { tipoProducto: 'Elaborado', presentaciones: [], escalas: [] },
      'presentaciones',
    ],
    [
      { tipoProducto: 'Elaborado', escalas: [escala(5, true), escala(5)] },
      'escalas.1.unidadesRinde',
    ],
    [
      { tipoProducto: 'Elaborado', escalas: [escala(5, true)] },
      'escalas.0.insumos',
    ],
    [
      mesaDulce({
        escalaMaximaMesaDulce: 10,
        escalas: [escala(12, true)],
      }),
      'escalaMaximaMesaDulce',
    ],
    [mesaDulce({ escalas: [escala(66), escala(7, true)] }), 'escalas'],
  ])('marca el error de %j', (datos, campo) => {
    expect(validar(datos)).toContain(campo);
  });
});
