import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from './config/config.service';
import { SwaggerModule } from '@nestjs/swagger';
import { buildSwaggerDocument } from './swagger.config';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  if (configService.app.cors) {
    app.enableCors();
  }

  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new HttpExceptionFilter());

  const document = buildSwaggerDocument(app);
  SwaggerModule.setup('api-docs', app, document);

  await app.listen(configService.app.port);
}
bootstrap();
