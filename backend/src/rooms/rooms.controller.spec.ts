import { Test } from '@nestjs/testing';
import { AuthGuard } from '../auth/auth.guard';
import { RoomStatus } from './room-status.enum';
import { RoomsController } from './rooms.controller';
import { RoomsService } from './rooms.service';

describe('RoomsController', () => {
  let controller: RoomsController;
  const service = {
    create: jest.fn().mockResolvedValue({}),
    findAll: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({}),
    updateStatus: jest.fn().mockResolvedValue({}),
    remove: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [RoomsController],
      providers: [{ provide: RoomsService, useValue: service }],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = moduleRef.get(RoomsController);
  });

  it('delega cada operación en el servicio', async () => {
    const dto = { number: '101', floor: 1, roomTypeId: 1 };
    await controller.create(dto);
    await controller.findAll({ status: RoomStatus.AVAILABLE });
    await controller.findOne(1);
    await controller.update(1, { floor: 2 });
    await controller.updateStatus(1, { status: RoomStatus.CLEANING });
    await controller.remove(1);

    expect(service.create).toHaveBeenCalledWith(dto);
    expect(service.findAll).toHaveBeenCalledWith({
      status: RoomStatus.AVAILABLE,
    });
    expect(service.findOne).toHaveBeenCalledWith(1);
    expect(service.update).toHaveBeenCalledWith(1, { floor: 2 });
    expect(service.updateStatus).toHaveBeenCalledWith(1, RoomStatus.CLEANING);
    expect(service.remove).toHaveBeenCalledWith(1);
  });
});
