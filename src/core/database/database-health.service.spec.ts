import type { DataSource } from 'typeorm';
import { DatabaseHealthService } from './database-health.service.js';

describe('DatabaseHealthService', () => {
  it('returns true when SELECT 1 succeeds', async () => {
    const queryMock = vi.fn().mockResolvedValue([{ '?column?': 1 }]);
    const fakeDataSource = { query: queryMock } as unknown as DataSource;

    const service = new DatabaseHealthService(fakeDataSource);
    await expect(service.checkReadiness()).resolves.toBe(true);
    expect(queryMock).toHaveBeenCalledWith('SELECT 1');
  });

  it('returns false without throwing when database query fails', async () => {
    const queryMock = vi
      .fn()
      .mockRejectedValue(new Error('connect ECONNREFUSED postgres://secret@host'));
    const fakeDataSource = { query: queryMock } as unknown as DataSource;

    const service = new DatabaseHealthService(fakeDataSource);
    await expect(service.checkReadiness()).resolves.toBe(false);
  });
});
