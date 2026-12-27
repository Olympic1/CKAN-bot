import { Snowflake } from 'discord.js';
import { Document, model, Schema } from 'mongoose';

export interface IUser {
  _id: Snowflake
  cooldowns: IRecord[]
}

export interface IRecord {
  guildId: Snowflake
  name: string
  date: Date
}

export type UserDoc = IUser & Document;

const userSchema = new Schema({
  // User ID
  _id: {
    type: String,
    required: true
  },
  cooldowns: {
    type: Array,
    default: []
  }
});

export const userModel = model<UserDoc>('User', userSchema);