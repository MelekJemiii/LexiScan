import mongoose, { Schema, type Model } from 'mongoose';

interface LimitData {
  _id: string;
  count: number;
  until: Date;
}
const LimitSchema = new Schema<LimitData>({ _id: String, count: { type: Number, default: 0 }, until: { type: Date, required: true, index: { expires: 0 } } }); // the database deletes old ones by itself

const Limit = (mongoose.models.Limit as Model<LimitData>) || mongoose.model<LimitData>('Limit', LimitSchema);
export default Limit;
