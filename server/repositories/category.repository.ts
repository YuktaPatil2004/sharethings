import { CategoryModel } from '../models/Category.model.ts';
import type { Category } from '../types.ts';

export const categoryRepository = {
  async listActive(): Promise<Category[]> {
    return CategoryModel.find({ active: true }).lean<Category[]>();
  },

  async listAll(): Promise<Category[]> {
    return CategoryModel.find({}).lean<Category[]>();
  },

  async findBySlug(slug: string): Promise<Category | null> {
    return CategoryModel.findOne({ slug }).lean<Category | null>();
  },

  async findById(id: string): Promise<Category | null> {
    return CategoryModel.findOne({ id }).lean<Category | null>();
  },

  async setActive(id: string, active: boolean): Promise<Category | null> {
    return CategoryModel.findOneAndUpdate({ id }, { $set: { active } }, { new: true }).lean<Category | null>();
  },
};
