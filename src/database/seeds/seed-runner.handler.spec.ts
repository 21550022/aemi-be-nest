import type { DataSource } from 'typeorm';
import type { Seeder } from './seed.interface.js';
import { runSeeds } from './seed-runner.handler.js';

describe('seed-runner.handler', () => {
  const createFakeDataSource = () => {
    const state = { isInitialized: false };
    const initializeMock = vi.fn(async () => {
      state.isInitialized = true;
    });
    const destroyMock = vi.fn(async () => {
      state.isInitialized = false;
    });

    const dataSource = {
      get isInitialized() {
        return state.isInitialized;
      },
      initialize: initializeMock,
      destroy: destroyMock,
    } as unknown as DataSource;

    return { dataSource, initializeMock, destroyMock };
  };

  it('runs seeders sequentially and destroys initialized DataSource in finally', async () => {
    const callOrder: string[] = [];
    const { dataSource, initializeMock, destroyMock } = createFakeDataSource();

    const seederA: Seeder = {
      name: 'SeederA',
      async run() {
        callOrder.push('A');
      },
    };
    const seederB: Seeder = {
      name: 'SeederB',
      async run() {
        callOrder.push('B');
      },
    };

    await runSeeds(dataSource, [seederA, seederB]);

    expect(callOrder).toEqual(['A', 'B']);
    expect(initializeMock).toHaveBeenCalledTimes(1);
    expect(destroyMock).toHaveBeenCalledTimes(1);
  });

  it('still destroys DataSource in finally when a seeder throws', async () => {
    const { dataSource, destroyMock } = createFakeDataSource();

    const failingSeeder: Seeder = {
      name: 'FailingSeeder',
      async run() {
        throw new Error('seed boom');
      },
    };

    await expect(runSeeds(dataSource, [failingSeeder])).rejects.toThrow('seed boom');
    expect(destroyMock).toHaveBeenCalledTimes(1);
  });
});
