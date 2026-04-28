import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ConfigService } from './config.service';
import * as yaml from 'yaml';
import * as fs from 'fs';
import * as path from 'path';

const replaceEnvVariables = (obj: any): any => {
  if (typeof obj === 'string') {
    return obj.replace(/\$\{([^}]+)\}/g, (_, key) => {
      return process.env[key] || '';
    });
  }
  if (typeof obj === 'object' && obj !== null) {
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        obj[key] = replaceEnvVariables(obj[key]);
      }
    }
  }
  return obj;
};

const configFactory = () => {
  const env = process.env.NODE_ENV || 'local';
  const configPath = path.join(process.cwd(), `${env}.yaml`);
  
  if (!fs.existsSync(configPath)) {
    throw new Error(`Config file ${configPath} not found`);
  }
  
  const configContent = fs.readFileSync(configPath, 'utf8');
  let config = yaml.parse(configContent);
  config = replaceEnvVariables(config);
  return config;
};

@Module({
  imports: [
    ConfigModule.forRoot({
      load: [configFactory],
      isGlobal: true,
    }),
  ],
  providers: [ConfigService],
  exports: [ConfigService],
})
export class AppConfigModule {}