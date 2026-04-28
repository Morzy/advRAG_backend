import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from './config/config.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  
  if (configService.app.cors) {
    app.enableCors();
  }
  
  await app.listen(configService.app.port);
}
bootstrap();