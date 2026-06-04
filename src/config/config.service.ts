import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';

@Injectable()
export class ConfigService {
  constructor(private nestConfigService: NestConfigService) {}

  get database() {
    return {
      host: this.nestConfigService.get<string>('database.host'),
      port: this.nestConfigService.get<number>('database.port'),
      username: this.nestConfigService.get<string>('database.username'),
      password: this.nestConfigService.get<string>('database.password'),
      database: this.nestConfigService.get<string>('database.name'),
    };
  }

  get app() {
    return {
      port: this.nestConfigService.get<number>('app.port', 3000),
      cors: this.nestConfigService.get<boolean>('app.cors', true),
    };
  }

  get jwt() {
    return {
      secret: this.nestConfigService.get<string>('jwt.secret'),
      expiresIn: this.nestConfigService.get<string>('jwt.expiresIn', '1h'),
    };
  }

  get llm() {
    return {
      provider: this.nestConfigService.get<string>('llm.provider', 'alibaba_tongyi'),
      model: this.nestConfigService.get<string>('llm.model', 'qwen-plus'),
      apiKey: this.nestConfigService.get<string>('llm.apiKey', ''),
      apiUrl: this.nestConfigService.get<string>('llm.apiUrl', ''),
    };
  }
}