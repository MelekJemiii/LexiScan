import mongoose, { Schema, Document, Model } from 'mongoose';

export const STAGES = ['check', 'negotiating', 'ready', 'signed'] as const;
export type Stage = (typeof STAGES)[number];

export interface Comment {
  id: string;
  /** The clause it is about, or '' for the whole contract. */
  clause: string;
  author: string;
  text: string;
  at: Date;
  guest: boolean;
}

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
  /** The new wording the person accepted, by clause. */
  accepted: Map<string, string>;
  stage: Stage;
  /** The other side, read from the text. */
  party: string;
  dates: { id: string; label: string; date: string }[];
  /** Older texts, oldest first. extractedText is always the latest. */
  versions: { fileName: string; text: string; at: Date }[];
  comments: Comment[];
  share: string | null;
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
    accepted: { type: Map, of: String, default: {} },
    stage: { type: String, enum: STAGES, default: 'check' },
    party: { type: String, default: '' },
    dates: [{ _id: false, id: String, label: String, date: String }],
    versions: [{ _id: false, fileName: String, text: String, at: Date }],
    comments: [{ _id: false, id: String, clause: String, author: String, text: String, at: Date, guest: Boolean }],
    share: { type: String, default: null, index: true },
  },
  { timestamps: true }
);

const Contract: Model<IContract> = mongoose.models.Contract || mongoose.model<IContract>('Contract', ContractSchema);

export default Contract;
