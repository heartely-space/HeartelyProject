import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReportDto, CreateStoryDto } from './community.dto';

@Injectable()
export class CommunityService {
  constructor(private readonly prisma: PrismaService) {}

  async stories(userId: string) {
    const rows = await this.prisma.story.findMany({
      where: { OR: [{ status: 'PUBLISHED', visibility: { in: ['PUBLIC', 'COMMUNITY'] } }, { authorId: userId }] },
      orderBy: { createdAt: 'desc' }, take: 50,
      include: { author: { select: { id: true, name: true } }, _count: { select: { comments: true, reactions: true } }, reactions: { where: { userId }, select: { id: true } } },
    });
    return rows.map(({ reactions, author, ...story }) => ({
      ...story,
      author: story.anonymous && story.authorId !== userId ? { id: null, name: 'Anonymous' } : author,
      reactionCount: story._count.reactions,
      commentCount: story._count.comments,
      reacted: reactions.length > 0,
    }));
  }

  createStory(authorId: string, dto: CreateStoryDto) {
    const visibility = (dto.visibility || 'COMMUNITY').toUpperCase();
    const status = visibility === 'PRIVATE' ? 'DRAFT' : 'PUBLISHED';
    return this.prisma.story.create({
      data: { authorId, title: dto.title.trim(), body: dto.body.trim(), category: dto.category.trim(), visibility, anonymous: dto.anonymous ?? false, status },
    });
  }

  async toggleReaction(userId: string, storyId: string) {
    const story = await this.prisma.story.findFirst({ where: { id: storyId, status: 'PUBLISHED' } });
    if (!story) throw new NotFoundException('Story not found');
    const existing = await this.prisma.reaction.findUnique({ where: { storyId_userId: { storyId, userId } } });
    if (existing) {
      await this.prisma.reaction.delete({ where: { id: existing.id } });
      return { reacted: false };
    }
    await this.prisma.reaction.create({ data: { storyId, userId } });
    return { reacted: true };
  }

  async comment(userId: string, storyId: string, body: string) {
    const story = await this.prisma.story.findFirst({ where: { id: storyId, status: 'PUBLISHED' } });
    if (!story) throw new NotFoundException('Story not found');
    if (story.visibility === 'PRIVATE') throw new ForbiddenException('Comments are disabled for private stories');
    return this.prisma.comment.create({ data: { storyId, authorId: userId, body: body.trim() }, include: { author: { select: { id: true, name: true } } } });
  }

  async report(reporterId: string, dto: CreateReportDto) {
    if (dto.storyId) {
      const story = await this.prisma.story.findUnique({ where: { id: dto.storyId }, select: { id: true } });
      if (!story) throw new NotFoundException('Story not found');
    }
    return this.prisma.report.create({ data: { reporterId, storyId: dto.storyId || null, reason: dto.reason.trim(), details: dto.details?.trim() || null, status: 'OPEN' } });
  }
}
