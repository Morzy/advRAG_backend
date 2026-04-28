import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import JwtUtil from '../utils/jwt.util';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private jwtUtil: JwtUtil,
    private clsService: ClsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader) {
      throw new UnauthorizedException('Authorization header is required');
    }

    const [bearer, token] = authHeader.split(' ');
    if (bearer !== 'Bearer' || !token) {
      throw new UnauthorizedException('Invalid authorization header format');
    }

    try {
      const payload = this.jwtUtil.verify(token);
      const userId = payload.sub;
      
      if (!userId) {
        throw new UnauthorizedException('Invalid token payload');
      }

      this.clsService.set('userId', userId);
      return true;
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}

export function getUserId(clsService: ClsService): number | undefined {
  return clsService.get('userId');
}