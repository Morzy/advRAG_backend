import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FrontendModule } from './modules/frontend/frontend.module';
import { LlmModule } from './modules/llm/llm.module';
import { CommonModule } from './common/common.module';
import { AppConfigModule } from './config/config.module';
import { ConfigService } from './config/config.service';

@Module({
  imports: [
    AppConfigModule,
    CommonModule,
    TypeOrmModule.forRootAsync({
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.database.host,
        port: configService.database.port,
        username: configService.database.username,
        password: configService.database.password,
        database: configService.database.database,
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        synchronize: true,
      }),
      inject: [ConfigService],
    }),
    FrontendModule,
    LlmModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}