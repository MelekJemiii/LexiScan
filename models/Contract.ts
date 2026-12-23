import mongoose, { Schema, Document, Model } from 'mongoose';

/** The analysis itself is not stored: it is recomputed from the text, so better rules reach old contracts too. */
export interface IContract extends Document {
  id: string;
  userId: mongoose.Types.ObjectId;
  fileName: string;
  fileType: string;
  fileSize: number;
  extractedText: string;
  score: 'Low' | 'Medium' | 'High' | null;
  findingCount: number;
  rewrites: { id: string; explanation: string; rewrite: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const ContractSchema = new Schema<IContract>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fileName: { type: String, required: true },
    fileType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    extractedText: { type: String, default: '' },
    score: { type: String, enum: ['Low', 'Medium', 'High', null], default: null },
    findingCount: { type: Number, default: 0 },
    rewrites: [{ _id: false, id: String, explanation: String, rewrite: String }],
  },
  { timestamps: true }
);

const Contract: Model<IContract> = mongoose.models.Contract || mongoose.model<IContract>('Contract', ContractSchema);

export default Contract;
