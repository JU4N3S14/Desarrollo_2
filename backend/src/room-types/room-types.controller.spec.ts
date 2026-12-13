import { Test } from '@nestjs/testing';
import { AuthGuard } from '../auth/auth.guard';
import { RoomTypesController } from './room-types.controller';
import { RoomTypesService } from './room-types.service';

describe('RoomTypesController', () => {
  let controller: RoomTypesController;
  const service = {
    create: jest.fn().mockResolvedValue({}),
    findAll: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({}),
    remove: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [RoomTypesController],
      providers: [{ provide: RoomTypesService, useValue: service }],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = moduleRef.get(RoomTypesController);
  });

  it('delega cada operación en el servicio', async () => {
    const dto = { name: 'Doble', capacity: 2, pricePerNight: 200000 };
    await controller.create(dto);
    await controller.findAll();
    await controller.findOne(1);
    await controller.update(1, { capacity: 3 });
    await controller.remove(1);

    expect(service.create).toHaveBeenCalledWith(dto);
    expect(service.findAll).toHaveBeenCalled();
    expect(service.findOne).toHaveBeenCalledWith(1);
    expect(service.update).toHaveBeenCalledWith(1, { capacity: 3 });
    expect(service.remove).toHaveBeenCalledWith(1);
  });
});
