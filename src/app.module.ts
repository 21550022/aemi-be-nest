import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { CoreModule } from './core/core.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [CoreModule, UsersModule, AuthModule],
  controllers: [AppController],
})
export class AppModule {}
