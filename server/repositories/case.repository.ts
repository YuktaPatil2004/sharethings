import { SupportCaseModel } from '../models/SupportCase.model.ts';
import type { SupportCase } from '../types.ts';

export const caseRepository = {
  async findById(id: string): Promise<SupportCase | null> {
    return SupportCaseModel.findOne({ id }).lean<SupportCase | null>();
  },

  async listAll(): Promise<SupportCase[]> {
    return SupportCaseModel.find({}).sort({ createdAt: -1 }).lean<SupportCase[]>();
  },

  async listForUser(userId: string, participantRentalIds: string[]): Promise<SupportCase[]> {
    return SupportCaseModel.find({
      $or: [{ reporterId: userId }, { rentalId: { $in: participantRentalIds } }],
    })
      .sort({ createdAt: -1 })
      .lean<SupportCase[]>();
  },

  async findOpenForUser(userId: string, participantRentalIds: string[]): Promise<SupportCase | null> {
    return SupportCaseModel.findOne({
      $or: [{ reporterId: userId }, { rentalId: { $in: participantRentalIds } }],
      status: { $nin: ['resolved', 'closed'] },
    }).lean<SupportCase | null>();
  },

  async countOpenOrInvestigating(): Promise<number> {
    return SupportCaseModel.countDocuments({ status: { $in: ['open', 'investigating'] } });
  },

  async create(supportCase: SupportCase): Promise<SupportCase> {
    const doc = await SupportCaseModel.create(supportCase);
    return doc.toObject();
  },

  async updateById(id: string, updates: Partial<SupportCase>): Promise<SupportCase | null> {
    return SupportCaseModel.findOneAndUpdate({ id }, { $set: updates }, { new: true }).lean<SupportCase | null>();
  },
};
