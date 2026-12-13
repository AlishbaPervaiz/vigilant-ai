// Purpose: AppController (ADDED). Public backend liveness endpoint GET /api/v1/health.
// Connects to: AppModule, health checks in README, frontend/api diagnostics.
import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'vigilant-ai-backend',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}
