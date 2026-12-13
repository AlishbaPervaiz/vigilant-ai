// Purpose: NotificationsService. Creates in-app notifications and serves the owner's inbox.
// Connects to: IncidentsService (assignment/comment notifications), NotificationsController, Topbar bell.
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Notification } from './entities/notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepo: Repository<Notification>,
  ) {}

  async createForUser(
    userId: string,
    type: string,
    message: string,
    incidentId?: string | null,
    manager?: EntityManager,
  ): Promise<void> {
    const repo = manager ? manager.getRepository(Notification) : this.notificationsRepo;
    await repo.save(
      repo.create({ userId, type, message, incidentId: incidentId ?? null, isRead: false }),
    );
  }

  async listMine(userId: string, query: { page?: number; limit?: number }) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const [data, total] = await this.notificationsRepo.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    const unread = await this.notificationsRepo.count({ where: { userId, isRead: false } });
    return { data, unreadCount: unread, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async markRead(id: string, userId: string) {
    const notification = await this.notificationsRepo.findOne({ where: { id, userId } });
    if (!notification) throw new NotFoundException('Notification not found.');
    notification.isRead = true;
    await this.notificationsRepo.save(notification);
    return notification;
  }

  async markAllRead(userId: string) {
    await this.notificationsRepo.update({ userId, isRead: false }, { isRead: true });
    return { updated: true };
  }
}
