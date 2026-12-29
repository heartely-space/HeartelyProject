import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/auth.types';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CsrfGuard } from '../auth/csrf.guard';
import { CreateCheckInDto } from './check-ins.dto';
import { CheckInsService } from './check-ins.service';

@Controller('check-ins')
@UseGuards(SessionAuthGuard)
export class CheckInsController {
  constructor(private readonly service: CheckInsService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.service.list(req.auth!.user.id);
  }

  @Post()
  @UseGuards(CsrfGuard)
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateCheckInDto) {
    return this.service.create(req.auth!.user.id, dto);
  }
}
