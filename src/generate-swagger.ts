import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { buildSwaggerDocument } from './swagger.config';
import * as fs from 'fs';
import * as path from 'path';

async function generate() {
  const app = await NestFactory.create(AppModule, { logger: false });

  const document = buildSwaggerDocument(app);

  const swaggerDir = path.join(process.cwd(), 'swagger');
  fs.mkdirSync(swaggerDir, { recursive: true });

  const outPath = path.join(swaggerDir, 'openapi.json');
  fs.writeFileSync(outPath, JSON.stringify(document, null, 2));

  console.log(`Swagger file generated: ${outPath}`);
  await app.close();
}

generate();
