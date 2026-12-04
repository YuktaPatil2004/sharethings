import { AuditEventModel } from '../models/AuditEvent.model.ts';
import type { AuditEvent } from '../types.ts';
import { generateId } from '../utils/helpers.ts';

export const auditRepository = {
  async append(input: {
    actorId: string;
    actorLabel: string;
    action: string;
    targetType: string;
    targetId: string;
    reason: string;
    priorState: string | null;
    newState: string | null;
  }): Promise<AuditEvent> {
    const doc = await AuditEventModel.create({
      id: generateId('aud', 4),
      ...input,
      timestamp: new Date().toISOString(),
    });
    return doc.toObject();
  },

  async listRecent(limit = 200): Promise<AuditEvent[]> {
    return AuditEventModel.find({}).sort({ timestamp: -1 }).limit(limit).lean<AuditEvent[]>();
  },
};
