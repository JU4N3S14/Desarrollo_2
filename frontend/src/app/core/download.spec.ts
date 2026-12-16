import { downloadBlob } from './download';

describe('downloadBlob', () => {
  afterEach(() => vi.restoreAllMocks());

  it('descarga con el nombre indicado y libera la URL temporal', () => {
    // jsdom no trae estas dos funciones del navegador.
    URL.createObjectURL = vi.fn(() => 'blob:prueba');
    URL.revokeObjectURL = vi.fn();
    let downloaded = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloaded = `${this.href} ${this.download}`;
    });

    downloadBlob(new Blob(['pdf']), 'cuenta.pdf');

    expect(downloaded).toBe('blob:prueba cuenta.pdf');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prueba');
  });
});
