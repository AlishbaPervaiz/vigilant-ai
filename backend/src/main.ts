// Purpose: Backend entry point. Validates required env vars (fail fast), then bootstraps NestJS
// with the /api/v1 prefix, global validation pipe, CORS (frontend origin only), helmet and the
// standard error filter. Connects to: AppModule, HttpExceptionFilter, frontend (calls /api/v1/*).
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

function assertRequiredEnv(): void {
  const required: Array<[string, string | undefined]> = [
    ['DATABASE_HOST', process.env.DATABASE_HOST],
    ['DATABASE_NAME', process.env.DATABASE_NAME],
    ['DATABASE_USER', process.env.DATABASE_USER],
    ['DATABASE_PASSWORD', process.env.DATABASE_PASSWORD],
    ['JWT_SECRET', process.env.JWT_SECRET],
  ];
  const missing = required.filter(([, v]) => !v || String(v).trim() === '').map(([k]) => k);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
        'Copy backend/.env.example to backend/.env and fill them in (see README).',
    );
  }
  if ((process.env.JWT_SECRET || '').length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long. Use a long random secret.');
  }
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }
}

async function bootstrap(): Promise<void> {
  assertRequiredEnv();
  const app = await NestFactory.create(AppModule);

  app.use(helmet());
  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  const port = Number(process.env.PORT || 3000);
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`Vigilant AI backend listening on http://localhost:${port}/api/v1`);
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start backend:', error instanceof Error ? error.message : error);
  process.exit(1);
});
