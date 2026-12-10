import { Schema, model, type HydratedDocument, type InferSchemaType, type Types } from 'mongoose';
import { toJSONOptions } from '../../utils/toJSON';

const reviewSchema = new Schema(
  {
    movie: { type: Schema.Types.ObjectId, ref: 'Movie', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 10 },
    // Stored as the user wrote it (trimmed only) so v2 can feed it to an AI summarizer unchanged.
    text: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true, toJSON: toJSONOptions },
);

reviewSchema.index({ movie: 1, user: 1 }, { unique: true }); // one review per user per movie
reviewSchema.index({ movie: 1, createdAt: -1 });
// V2 readiness: find a movie's reviews changed since its AI summary was generated.
reviewSchema.index({ movie: 1, updatedAt: -1 });

export type ReviewFields = InferSchemaType<typeof reviewSchema>;
export type ReviewDoc = HydratedDocument<ReviewFields>;
export const Review = model('Review', reviewSchema);

export interface ReviewDTO {
  id: string;
  movie: string;
  user: { id: string; username: string };
  rating: number;
  text: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Expects `user` to be populated with `username`. */
export function toReviewDTO(doc: ReviewDoc): ReviewDTO {
  const user = doc.user as unknown as { _id: Types.ObjectId; username: string } | Types.ObjectId;
  const populated = user && typeof user === 'object' && 'username' in user;
  return {
    id: doc.id,
    movie: String(doc.movie),
    user: populated
      ? { id: String(user._id), username: user.username }
      : { id: String(user), username: '[deleted]' },
    rating: doc.rating,
    text: doc.text,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}
