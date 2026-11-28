import { ServiceUnavailableException } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { DatabaseHealthService } from './core/database/database-health.service.js';

describe('AppController', () => {
  let appController: AppController;
  let checkReadinessMock: ReturnType<typeof vi.fn<() => Promise<boolean>>>;

  beforeEach(async () => {
    checkReadinessMock = vi.fn<() => Promise<boolean>>().mockResolvedValue(true);

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: DatabaseHealthService,
          useValue: {
            checkReadiness: checkReadinessMock,
          },
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('GET /health', () => {
    it('returns ok status', () => {
      expect(appController.getLiveness()).toEqual({ status: 'ok' });
    });
  });

  describe('GET /health/ready', () => {
    it('returns ok and database up when readiness check passes', async () => {
      await expect(appController.getReadiness()).resolves.toEqual({
        status: 'ok',
        database: 'up',
      });
    });

    it('throws ServiceUnavailableException when readiness check fails', async () => {
      checkReadinessMock.mockResolvedValueOnce(false);
      await expect(appController.getReadiness()).rejects.toThrow(ServiceUnavailableException);
    });
  });
});
