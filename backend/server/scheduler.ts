import crypto from 'node:crypto';
import { getDb, saveDb, appendAudit } from './store.ts';

export function runDueAndOverdueChecks(): { remindersSent: number; markedOverdue: number } {
  const db = getDb();
  const today = new Date().toISOString().slice(0, 10);
  const tomorrowDate = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  let remindersSent = 0;
  let markedOverdue = 0;

  for (const rental of db.rentals) {
    if (rental.status === 'picked_up' || rental.status === 'due') {
      const listing = db.listings.find((l) => l.id === rental.listingId);
      const title = listing?.title || rental.code;

      if (!rental.dueReminderSent && rental.endDate === tomorrowDate) {
        rental.dueReminderSent = true;
        rental.status = 'due';
        rental.updatedAt = new Date().toISOString();
        db.notifications.unshift({
          id: `notif-${crypto.randomBytes(4).toString('hex')}`,
          recipientId: rental.borrowerId,
          title: `Return due tomorrow · ${title}`,
          message: `Please coordinate return handover for ${rental.code} before ${rental.endDate}.`,
          linkPath: '/my-rentals',
          category: 'reminder',
          read: false,
          deliveryStatus: 'delivered',
          createdAt: new Date().toISOString(),
        });
        remindersSent += 1;
      }

      if (rental.endDate < today && !rental.returnBorrowerAckAt && !rental.overdueNoticeSent) {
        const prior = rental.status;
        rental.status = 'overdue';
        rental.overdueNoticeSent = true;
        rental.flaggedForReview = true;
        rental.updatedAt = new Date().toISOString();

        for (const recipientId of [rental.borrowerId, rental.lenderId]) {
          db.notifications.unshift({
            id: `notif-${crypto.randomBytes(4).toString('hex')}`,
            recipientId,
            title: `Overdue return notice · ${rental.code}`,
            message: `${title} was due ${rental.endDate}. Please record return or open a support case. No automatic penalty has been charged.`,
            linkPath: '/my-rentals',
            category: 'reminder',
            read: false,
            deliveryStatus: 'delivered',
            createdAt: new Date().toISOString(),
          });
        }
        appendAudit(
          'system_scheduler',
          'Due/Overdue Worker',
          'rental_marked_overdue',
          'rental',
          rental.code,
          'Return acknowledgement not recorded by due date',
          prior,
          'overdue'
        );
        markedOverdue += 1;
      }
    }
  }

  if (remindersSent > 0 || markedOverdue > 0) {
    saveDb();
  }
  return { remindersSent, markedOverdue };
}

export function startBackgroundScheduler(): ReturnType<typeof setInterval> {
  runDueAndOverdueChecks();
  return setInterval(() => {
    runDueAndOverdueChecks();
  }, 60_000);
}
