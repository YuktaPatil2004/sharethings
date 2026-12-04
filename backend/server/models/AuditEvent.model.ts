import mongoose, { Schema } from 'mongoose';
import type { AuditEvent } from '../types.ts';

const AuditEventSchema = new Schema<AuditEvent>(
  {
    id: { type: String, required: true, unique: true, index: true },
    actorId: { type: String, required: true, index: true },
    actorLabel: { type: String, required: true },
    action: { type: String, required: true, index: true },
    targetType: { type: String, required: true },
    targetId: { type: String, required: true, index: true },
    reason: { type: String, required: true },
    priorState: { type: String, default: null },
    newState: { type: String, default: null },
    timestamp: { type: String, required: true, index: -1 },
  },
  { versionKey: false }
);

export const AuditEventModel =
  mongoose.models.AuditEvent || mongoose.model<AuditEvent>('AuditEvent', AuditEventSchema);
