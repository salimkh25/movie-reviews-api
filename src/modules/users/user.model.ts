import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { toJSONOptions } from '../../utils/toJSON';

export const ROLES = ['user', 'admin'] as const;

const userSchema = new Schema(
  {
    username: { type: String, required: true, trim: true, minlength: 3, maxlength: 30 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'user', required: true },
    // Bumped on logout and password change; tokens carrying an older version are rejected.
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: toJSONOptions },
);

// Case-insensitive uniqueness: 'alice' and 'ALICE' cannot both exist (no impersonation in reviews).
userSchema.index(
  { username: 1 },
  { name: 'username_ci_unique', unique: true, collation: { locale: 'en', strength: 2 } },
);

export type UserFields = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserFields>;
export const User = model('User', userSchema);

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: 'user' | 'admin';
  createdAt: Date;
  updatedAt: Date;
}

export function toPublicUser(doc: UserDoc): PublicUser {
  return doc.toJSON() as unknown as PublicUser;
}
