import mongoose, { Schema, Document, Model } from 'mongoose';
import { seal, unseal } from '@/lib/crypt';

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
  /** The new wording the person accepted, by clause. Encrypted: use sealAll and unsealAll. */
  accepted: Map<string, string>;
  /** See mapOf in lib/contracts.ts. */
  map: string;
  stage: Stage;
  /** The other side, read from the text. */
  party: string;
  dates: { id: string; label: string; date: string }[];
  /** Older texts, oldest first. extractedText is always the latest. */
  versions: { fileName: string; text: string; at: Date }[];
  comments: Comment[];
  /** The link itself is encrypted. It is found again by its fingerprint. */
  share: string | null;
  shareKey: string | null;
  shareUntil: Date | null;
  /** How often a guest opened the link, and when they last did. */
  opened: { count: number; last: Date | null };
  createdAt: Date;
  updatedAt: Date;
}

/** Encrypted on the way into the database, and readable again on the way out. */
const Text = { type: String, set: seal, get: unseal };

const ContractSchema = new Schema<IContract>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fileName: { ...Text, required: true },
    fileType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    extractedText: { ...Text, default: '' },
    score: { type: String, enum: ['Low', 'Medium', 'High', null], default: null },
    findingCount: { type: Number, default: 0 },
    rewrites: [new Schema({ id: String, explanation: Text, rewrite: Text }, { _id: false, id: false, toJSON: { getters: true } })],
    accepted: { type: Map, of: String, default: {} },
    map: { type: String, default: '' },
    stage: { type: String, enum: STAGES, default: 'check' },
    party: { ...Text, default: '' },
    dates: [{ _id: false, id: String, label: String, date: String }],
    versions: [new Schema({ fileName: Text, text: Text, at: Date }, { _id: false, id: false })],
    comments: [new Schema({ id: String, clause: String, author: String, text: Text, at: Date, guest: Boolean }, { _id: false, id: false, toJSON: { getters: true } })],
    share: { ...Text, default: null },
    shareKey: { type: String, default: null, index: true },
    shareUntil: { type: Date, default: null },
    opened: { count: { type: Number, default: 0 }, last: { type: Date, default: null } },
  },
  { timestamps: true }
);

const Contract: Model<IContract> = mongoose.models.Contract || mongoose.model<IContract>('Contract', ContractSchema);

export default Contract;
