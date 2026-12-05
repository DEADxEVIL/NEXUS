import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { cert, getApps, initializeApp, ServiceAccount } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';

@Injectable()
export class FirebasePushService {
  private readonly logger = new Logger(FirebasePushService.name);
  private ready = false;
  constructor(private readonly prisma: PrismaService) {}

  private messaging() {
    if (!this.ready) {
      const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
      if (!raw) return null;
      try {
        const serviceAccount = JSON.parse(raw) as ServiceAccount;
        if (!getApps().length) initializeApp({ credential: cert(serviceAccount) });
        this.ready = true;
      } catch {
        this.logger.error('Firebase Admin initialization failed. Push delivery is disabled.');
        return null;
      }
    }
    return getMessaging();
  }

  async sendToUser(userId: string, title: string, body: string, notificationId?: string) {
    if (!this.messaging()) return;
    const tokens = await this.prisma.deviceFcmToken.findMany({ where: { userId }, select: { id: true, token: true } });
    await this.send(tokens, title, body, notificationId);
  }

  async sendToAll(title: string, body: string, notificationId?: string) {
    if (!this.messaging()) return;
    const tokens = await this.prisma.deviceFcmToken.findMany({ select: { id: true, token: true } });
    await this.send(tokens, title, body, notificationId);
  }

  private async send(rows: Array<{id: string; token: string}>, title: string, body: string, notificationId?: string) {
    const messaging = this.messaging();
    if (!messaging) return;
    for (let i = 0; i < rows.length; i += 500) {
      const batch = rows.slice(i, i + 500);
      try {
        const result = await messaging.sendEachForMulticast({
          tokens: batch.map(x => x.token), notification: { title, body },
          data: notificationId ? { notificationId } : {},
        });
        const stale = result.responses.flatMap((r, index) => !r.success &&
          ['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(r.error?.code ?? '')
          ? [batch[index].id] : []);
        if (stale.length) await this.prisma.deviceFcmToken.deleteMany({ where: { id: { in: stale } } });
      } catch {
        this.logger.warn('Firebase push batch failed; notification history remains saved.');
      }
    }
  }
}
