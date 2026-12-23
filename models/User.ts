import mongoose, { Schema, Document, Model } from 'mongoose';
import { seal, unseal } from '@/lib/crypt';
import { DEFAULT_RULES } from '@/lib/rules';

export interface IUser extends Document {
  email: string;
  password: string;
  name: string;
  /** The house rules this person wants checked, see lib/rules.ts. */
  rules: string[];
  session: number;
  /** Two-step sign-in. `on` stays false until the first code is right. */
  twoStep: { on: boolean; secret: string; lastStep: number; backup: string[] };
  signIns: { at: Date; device: string }[];
  createdAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
          },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    session: { type: Number, default: 0 },
    twoStep: {
      on: { type: Boolean, default: false },
      secret: { type: String, default: '', set: seal, get: unseal },
      lastStep: { type: Number, default: 0 },
      backup: { type: [String], default: [] },
    },
    signIns: [{ _id: false, at: Date, device: String }],
    rules: { type: [String], default: () => [...DEFAULT_RULES] },
  },
  { timestamps: true }
);

const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

export default User;
