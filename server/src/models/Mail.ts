import mongoose, { Schema, Document } from 'mongoose';

export interface IMailAttachment {
  type: 'equipment' | 'skill' | 'pill' | 'material' | 'item';
  itemId?: string;
  name: string;
  quantity: number;
  quality?: string;
  itemData?: Record<string, any>;
}

export interface IMail extends Document {
  characterId: mongoose.Types.ObjectId;
  sender: string;
  title: string;
  content: string;
  attachments: IMailAttachment[];
  isRead: boolean;
  isClaimed: boolean;
  expiredAt: Date;
  createdAt: Date;
}

const MailSchema = new Schema<IMail>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
    },
    sender: {
      type: String,
      default: '系统',
    },
    title: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      default: '',
    },
    attachments: [{
      type: { type: String, required: true },
      itemId: String,
      name: String,
      quantity: { type: Number, default: 1 },
      quality: String,
      itemData: Schema.Types.Mixed,
    }],
    isRead: {
      type: Boolean,
      default: false,
    },
    isClaimed: {
      type: Boolean,
      default: false,
    },
    expiredAt: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
  },
  {
    timestamps: true,
  }
);

MailSchema.index({ characterId: 1 });
MailSchema.index({ characterId: 1, expiredAt: 1 });
// TTL index: MongoDB auto-deletes expired mails
MailSchema.index({ expiredAt: 1 }, { expireAfterSeconds: 0 });

export const Mail = mongoose.model<IMail>('Mail', MailSchema);
