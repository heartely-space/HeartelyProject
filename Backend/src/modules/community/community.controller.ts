import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/auth.types';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CsrfGuard } from '../auth/csrf.guard';
import { CommunityService } from './community.service';
import { CreateCommentDto, CreateReportDto, CreateStoryDto } from './community.dto';

@Controller()
@UseGuards(SessionAuthGuard)
export class CommunityController {
  constructor(private readonly service: CommunityService) {}

  @Get('stories')
  stories(@Req() req: AuthenticatedRequest) { return this.service.stories(req.auth!.user.id); }

  @Post('stories')
  @UseGuards(CsrfGuard)
  createStory(@Req() req: AuthenticatedRequest, @Body() dto: CreateStoryDto) {
    return this.service.createStory(req.auth!.user.id, dto);
  }

  @Post('stories/:id/reactions')
  @UseGuards(CsrfGuard)
  react(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.toggleReaction(req.auth!.user.id, id);
  }

  @Post('stories/:id/comments')
  @UseGuards(CsrfGuard)
  comment(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: CreateCommentDto) {
    return this.service.comment(req.auth!.user.id, id, dto.body);
  }

  @Post('reports')
  @UseGuards(CsrfGuard)
  report(@Req() req: AuthenticatedRequest, @Body() dto: CreateReportDto) {
    return this.service.report(req.auth!.user.id, dto);
  }
}
