import { config } from 'dotenv';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { JsonLogger } from './logging/json-logger';

// Se carga antes de crear la app para que LOG_FILE y LOG_LEVEL del .env apliquen desde el arranque.
config({ path: ['.env', '../.env'], quiet: true });

async function bootstrap() {
  const logger = new JsonLogger({
    file: process.env.LOG_FILE,
    level: process.env.LOG_LEVEL,
  });
  const app = await NestFactory.create(AppModule, { logger });
  // Orígenes permitidos para el frontend, separados por comas
  // (p. ej. http://localhost:4200,https://hotel-bahia.vercel.app).
  app.enableCors({
    origin: (process.env.CORS_ORIGIN ?? 'http://localhost:4200')
      .split(',')
      .map((o) => o.trim()),
  });
  app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
);
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
