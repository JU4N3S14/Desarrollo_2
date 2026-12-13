import { Test } from '@nestjs/testing';
import { AuthGuard } from '../auth/auth.guard';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

describe('DashboardController', () => {
  it('delega el resumen en el servicio', async () => {
    const service = { summary: jest.fn().mockReturnValue('resumen') };
    const moduleRef = await Test.createTestingModule({
      controllers: [DashboardController],
      providers: [{ provide: DashboardService, useValue: service }],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    expect(moduleRef.get(DashboardController).summary()).toBe('resumen');
  });
});
