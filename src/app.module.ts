import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { CoreModule } from './core/core.module.js';

@Module({
  imports: [CoreModule],
  controllers: [AppController],
})
export class AppModule {}
