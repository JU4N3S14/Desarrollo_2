import { Test } from '@nestjs/testing';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';

describe('CatalogController', () => {
  it('delega la búsqueda en el servicio', async () => {
    const service = { search: jest.fn().mockResolvedValue([]) };
    const moduleRef = await Test.createTestingModule({
      controllers: [CatalogController],
      providers: [{ provide: CatalogService, useValue: service }],
    }).compile();

    await moduleRef.get(CatalogController).search({ guests: 2 });
    expect(service.search).toHaveBeenCalledWith({ guests: 2 });
  });
});
