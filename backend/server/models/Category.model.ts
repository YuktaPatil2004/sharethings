import mongoose, { Schema } from 'mongoose';
import type { Category } from '../types.ts';

const CategorySchema = new Schema<Category>(
  {
    id: { type: String, required: true, unique: true, index: true },
    slug: { type: String, required: true, unique: true, trim: true, index: true },
    label: { type: String, required: true, trim: true },
    icon: { type: String, required: true, trim: true },
    active: { type: Boolean, default: true, index: true },
  },
  { versionKey: false }
);

export const CategoryModel = mongoose.models.Category || mongoose.model<Category>('Category', CategorySchema);
