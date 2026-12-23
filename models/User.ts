import mongoose, { Schema, Document, Model } from 'mongoose';
import { DEFAULT_RULES } from '@/lib/rules';

export interface IUser extends Document {
  email: string;
  password: string;
  name: string;
  /** The house rules this person wants checked, see lib/rules.ts. */
  rules: string[];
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
      minlength: 6,
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    rules: { type: [String], default: () => [...DEFAULT_RULES] },
  },
  { timestamps: true }
);

const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

export default User;
