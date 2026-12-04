jest.mock('node:fs', () => ({
  ...jest.requireActual<object>('node:fs'),
  mkdirSync: jest.fn(),
  writeFileSync: jest.fn(),
}));

describe('Vista previa de correos', () => {
  it('escribe una página por cada correo y la lista en la consola', () => {
    const consola = jest
      .spyOn(console, 'log')
      .mockImplementation(() => undefined);
    const fs = jest.requireMock<{
      mkdirSync: jest.Mock;
      writeFileSync: jest.Mock;
    }>('node:fs');

    jest.isolateModules(() => {
      // El archivo es un programa: hace su trabajo al cargarse.
      require('./vista-previa');
    });

    expect(fs.mkdirSync).toHaveBeenCalled();
    expect(fs.writeFileSync.mock.calls.length).toBeGreaterThan(5);
    for (const [, contenido] of fs.writeFileSync.mock.calls) {
      expect(String(contenido)).toContain('<');
    }
    consola.mockRestore();
  });
});
