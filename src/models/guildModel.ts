import { Snowflake } from 'discord.js';
import { Document, model, Schema } from 'mongoose';

export interface IGuild {
  _id: Snowflake
  name: string
}

export type GuildDoc = IGuild & Document;

const guildSchema = new Schema<GuildDoc>({
  // Guild ID
  _id: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true
  }
});

export const guildModel = model<GuildDoc>('Guild', guildSchema);