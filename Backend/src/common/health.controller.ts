import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Response } from 'express';
import { Connection } from 'mongoose';
import { Public } from './decorators/public.decorator';

@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Public()
  @Get()
  check(@Res({ passthrough: true }) res: Response) {
    const dbReady = this.connection.readyState === 1;
    if (!dbReady) {
      res.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return {
      status: dbReady ? 'ok' : 'degraded',
      service: 'MotoCruze API',
      database: dbReady ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    };
  }
}
