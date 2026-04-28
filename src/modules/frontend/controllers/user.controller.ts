import { Controller, Post, Body, Get, Param, UseGuards } from '@nestjs/common';
import { UserService } from '../services/user.service';
import { AuthGuard } from '../../../guards/auth.guard';
import JwtUtil from '../../../utils/jwt.util';
import { User } from '../entities/user.entity';

@Controller('users')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly jwtUtil: JwtUtil,
  ) {}

  @Post('register')
  async register(
    @Body('username') username: string,
    @Body('password') password: string,
    @Body('email') email: string,
  ): Promise<User> {
    return this.userService.create(username, password, email);
  }

  @Post('login')
  async login(
    @Body('email') email: string,
    @Body('password') password: string,
  ): Promise<{ user: User, access_token: string }> {
    const user = await this.userService.validatePassword(email, password);
    if (!user) {
      throw new Error('Invalid credentials');
    }
    const access_token = this.jwtUtil.sign({ email: user.email, sub: user.id });
    return { user, access_token };
  }

  @UseGuards(AuthGuard)
  @Get(':id')
  async findOne(@Param('id') id: number): Promise<User> {
    return this.userService.findOne(id);
  }
}