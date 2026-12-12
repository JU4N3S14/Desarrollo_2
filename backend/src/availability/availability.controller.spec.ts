import { Test } from '@nestjs/testing';
import { AuthGuard } from '../auth/auth.guard';
import { AvailabilityController } from './availability.controller';
import { AvailabilityService } from './availability.service';

describe('AvailabilityController', () => {
  let controller: AvailabilityController;
  const service = { findFree: jest.fn(), calendar: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [AvailabilityController],
      providers: [{ provide: AvailabilityService, useValue: service }],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = moduleRef.get(AvailabilityController);
  });

  it('findFree delega en el servicio con la consulta', () => {
    const query = { checkIn: '2026-12-20', checkOut: '2026-12-22' };
    service.findFree.mockReturnValue('libres');
    expect(controller.findFree(query)).toBe('libres');
    expect(service.findFree).toHaveBeenCalledWith(query);
  });

  it('calendar delega en el servicio con el mes', () => {
    service.calendar.mockReturnValue('calendario');
    expect(controller.calendar({ month: '2026-12' })).toBe('calendario');
    expect(service.calendar).toHaveBeenCalledWith('2026-12');
  });
});
