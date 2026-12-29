import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CsrfGuard } from '../auth/csrf.guard';
import { GuidanceDto } from './guidance.dto';

@Controller('conversations')
@UseGuards(SessionAuthGuard, CsrfGuard)
export class MessagingController {
  @Post('guidance')
  guidance(@Body() dto: GuidanceDto) {
    const prompts: Record<string, string> = {
      gentle: 'Could you tell me a little more about what you are feeling, and what would help you feel heard?',
      direct: 'What is the main thing you need your partner to understand, and what specific change are you asking for?',
      empathetic: 'It sounds like this matters to you. What do you think your partner may be experiencing, too?',
      playful: 'If you could turn this into one small team challenge, what would a good first step look like?',
    };
    return {
      response: prompts[dto.tone] || prompts.gentle,
      prompt: prompts[dto.tone] || prompts.gentle,
      tone: dto.tone,
      source: 'built-in-guidance',
      note: 'This is a built-in conversation prompt, not an AI-generated or professional counselling response.',
    };
  }
}
