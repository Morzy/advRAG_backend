import { Module, Global } from '@nestjs/common';
import { ClsModule } from 'nestjs-cls';
import { AuthGuard } from '../guards/auth.guard';
import JwtUtil from '../utils/jwt.util';

@Global()
@Module({
  imports: [
    // Register the ClsModule,
    ClsModule.forRoot({
      middleware: {
        // automatically mount the
        // ClsMiddleware for all routes
        mount: true,
        // and use the setup method to
        // provide default store values.
        setup: (cls, req) => {
          cls.set('userId', req.headers['x-user-id']);
        },
      },
    }),
  ],
  providers: [JwtUtil, AuthGuard],
  exports: [JwtUtil, AuthGuard],
})
export class CommonModule {}