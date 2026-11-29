import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from './common/decorators/public.decorator.js';
import { DatabaseHealthService } from './core/database/database-health.service.js';

@ApiExcludeController()
@Public()
@Controller('health')
export class AppController {
  constructor(private readonly databaseHealthService: DatabaseHealthService) {}

  @Get()
  getLiveness(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('ready')
  async getReadiness(): Promise<{ status: 'ok'; database: 'up' }> {
    const isDatabaseReady = await this.databaseHealthService.checkReadiness();
    if (!isDatabaseReady) {
      throw new ServiceUnavailableException({
        status: 'error',
        database: 'down',
      });
    }

    return {
      status: 'ok',
      database: 'up',
    };
  }
}
