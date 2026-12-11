import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { toJSONOptions } from '../../utils/toJSON';
import { GENRES, type Genre } from './genres';

const movieSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    releaseYear: { type: Number, required: true },
    genres: { type: [{ type: String, enum: GENRES }], required: true },
    director: { type: String, required: true, trim: true, maxlength: 100 },
    actors: { type: [String], default: [] },
    description: { type: String, default: '', maxlength: 2000 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    // Server-owned aggregates, recalculated from the reviews collection (see reviews.service).
    reviewCount: { type: Number, default: 0 },
    averageRating: { type: Number, default: null }, // null = no reviews yet (not the same as a low rating)
  },
  { timestamps: true, toJSON: toJSONOptions },
);

// Case-insensitive: 'The Matrix' (1999) and 'the matrix' (1999) are the same movie.
movieSchema.index(
  { title: 1, releaseYear: 1 },
  { name: 'title_year_ci_unique', unique: true, collation: { locale: 'en', strength: 2 } },
);
movieSchema.index({ genres: 1 });
// Sort indexes end with _id, matching the list's tie-breaker, so MongoDB can return pages in index order.
movieSchema.index({ releaseYear: 1, _id: 1 });
movieSchema.index({ createdAt: 1, _id: 1 });
movieSchema.index({ reviewCount: 1, _id: 1 });
movieSchema.index({ averageRating: -1 });
// V2 readiness: lets a future AI job find movies changed since it last ran.
movieSchema.index({ updatedAt: -1 });

export type MovieFields = InferSchemaType<typeof movieSchema>;
export type MovieDoc = HydratedDocument<MovieFields>;
export const Movie = model('Movie', movieSchema);

export interface MovieDTO {
  id: string;
  title: string;
  releaseYear: number;
  genres: Genre[];
  director: string;
  actors: string[];
  description: string;
  createdBy: string;
  reviewCount: number;
  /** null until the movie has at least one review */
  averageRating: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toMovieDTO(doc: MovieDoc): MovieDTO {
  const json = doc.toJSON() as Record<string, unknown>;
  return { ...json, createdBy: String(doc.createdBy as Types.ObjectId) } as unknown as MovieDTO;
}
