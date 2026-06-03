import mongoose, { Schema, Document } from 'mongoose';

export interface IFarmPlot {
  index: number;
  herbId: string | null;
  plantedAt: Date | null;
}

export interface IFarm extends Document {
  characterId: mongoose.Types.ObjectId;
  level: number;
  exp: number;
  plotCount: number;
  plots: IFarmPlot[];
}

const FarmPlotSchema = new Schema<IFarmPlot>(
  {
    index: { type: Number, required: true },
    herbId: { type: String, default: null },
    plantedAt: { type: Date, default: null },
  },
  { _id: false }
);

const FarmSchema = new Schema<IFarm>(
  {
    characterId: { type: Schema.Types.ObjectId, ref: 'Character', required: true, unique: true },
    level: { type: Number, default: 1 },
    exp: { type: Number, default: 0 },
    plotCount: { type: Number, default: 1 },
    plots: { type: [FarmPlotSchema], default: [{ index: 0, herbId: null, plantedAt: null }] },
  },
  { timestamps: true }
);

export const Farm = mongoose.model<IFarm>('Farm', FarmSchema);
