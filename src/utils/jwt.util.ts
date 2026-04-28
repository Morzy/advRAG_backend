import * as jwt from 'jsonwebtoken';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '../config/config.service';

@Injectable()
export class JwtUtil {
  private readonly secret: string;
  private readonly expiresIn: string = '12h';

  constructor(private configService: ConfigService) {
    this.secret = this.configService.jwt.secret;
  }

  sign(payload: any): string {
    return jwt.sign(payload, this.secret, { expiresIn: this.expiresIn } as jwt.SignOptions);
  }

  verify(token: string): any {
    try {
      return jwt.verify(token, this.secret);
    } catch (error) {
      throw new Error('Invalid token');
    }
  }

  decode(token: string): any {
    return jwt.decode(token);
  }
}

export default JwtUtil;