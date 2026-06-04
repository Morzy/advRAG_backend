import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  Patch,
  UseGuards,
  ParseIntPipe,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { UserService } from '../services/user.service';
import { AuthGuard } from '../../../guards/auth.guard';
import { ClsService } from 'nestjs-cls';
import JwtUtil from '../../../utils/jwt.util';
import { UpdateUserDto } from '../dto/update-user.dto';

@ApiTags('Users')
@Controller('users')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly jwtUtil: JwtUtil,
    private readonly clsService: ClsService,
  ) {}

  @Post('register')
  register(
    @Body('username') username: string,
    @Body('password') password: string,
    @Body('email') email: string,
  ) {
    return this.userService.create(username, password, email);
  }

  @Post('login')
  async login(
    @Body('email') email: string,
    @Body('password') password: string,
  ) {
    const user = await this.userService.validatePassword(email, password);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const access_token = this.jwtUtil.sign({ email: user.email, sub: user.id });
    return { user, access_token };
  }

  @ApiBearerAuth('JWT')
  @UseGuards(AuthGuard)
  @Get('me')
  getMe() {
    const userId = this.clsService.get<number>('userId');
    return this.userService.findOne(userId);
  }

  @ApiBearerAuth('JWT')
  @UseGuards(AuthGuard)
  @Patch('me')
  updateMe(@Body() dto: UpdateUserDto) {
    const userId = this.clsService.get<number>('userId');
    return this.userService.update(userId, dto);
  }

  @ApiBearerAuth('JWT')
  @UseGuards(AuthGuard)
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.userService.findOne(id);
  }
}
