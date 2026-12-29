import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCheckInDto } from './check-ins.dto';

@Injectable()
export class CheckInsService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.checkIn.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 100 });
  }

  create(userId: string, dto: CreateCheckInDto) {
    return this.prisma.checkIn.create({
      data: { userId, connectionLevel: dto.connectionLevel.toUpperCase(), note: dto.note?.trim() || null },
    });
  }
}
