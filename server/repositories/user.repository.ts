import { UserModel } from '../models/User.model.ts';
import type { User, UserRole, UserStatus } from '../types.ts';

export const userRepository = {
  async findById(id: string): Promise<User | null> {
    return UserModel.findOne({ id }).lean<User | null>();
  },

  async findByIds(ids: string[]): Promise<User[]> {
    if (ids.length === 0) return [];
    return UserModel.find({ id: { $in: ids } }).lean<User[]>();
  },

  async findByEmailOrPhone(emailOrPhone: string): Promise<User | null> {
    return UserModel.findOne({ emailOrPhone: emailOrPhone.trim().toLowerCase() }).lean<User | null>();
  },

  async findMembers(): Promise<User[]> {
    return UserModel.find({ role: 'member' }).lean<User[]>();
  },

  async findActiveByRole(role: UserRole): Promise<User[]> {
    return UserModel.find({ role, status: 'active' }).lean<User[]>();
  },

  async create(user: User): Promise<User> {
    const doc = await UserModel.create(user);
    return doc.toObject();
  },

  async updateById(id: string, updates: Partial<User>): Promise<User | null> {
    return UserModel.findOneAndUpdate({ id }, { $set: updates }, { new: true }).lean<User | null>();
  },

  async incrementCompletedRentals(id: string): Promise<void> {
    await UserModel.updateOne({ id }, { $inc: { completedRentalsCount: 1 } });
  },

  async setStatus(id: string, status: UserStatus): Promise<User | null> {
    return UserModel.findOneAndUpdate({ id }, { $set: { status } }, { new: true }).lean<User | null>();
  },
};
