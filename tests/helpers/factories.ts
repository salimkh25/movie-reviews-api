import { register } from '../../src/modules/auth/auth.service';
import { User, type PublicUser } from '../../src/modules/users/user.model';
import type { AuthUser, Role } from '../../src/types/express';
import { createMovie } from '../../src/modules/movies/movies.service';
import type { CreateMovieInput } from '../../src/modules/movies/movies.schemas';
import type { MovieDTO } from '../../src/modules/movies/movie.model';
import { createReview } from '../../src/modules/reviews/reviews.service';
import type { ReviewDTO } from '../../src/modules/reviews/review.model';

let counter = 0;

export interface CreatedUser {
  user: PublicUser;
  token: string;
  password: string;
  /** The same user in the shape services receive as `actor`. */
  actor: AuthUser;
}

export async function createUser(
  overrides: Partial<{ username: string; email: string; password: string; role: Role }> = {},
): Promise<CreatedUser> {
  counter += 1;
  const password = overrides.password ?? 'password123';
  const { user, token } = await register({
    username: overrides.username ?? `user_${counter}`,
    email: overrides.email ?? `user${counter}@example.com`,
    password,
  });
  if (overrides.role && overrides.role !== 'user') {
    await User.updateOne({ _id: user.id }, { role: overrides.role });
    user.role = overrides.role;
  }
  return { user, token, password, actor: { id: user.id, role: user.role, username: user.username } };
}

export function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

let movieCounter = 0;

export function movieInput(overrides: Partial<CreateMovieInput> = {}): CreateMovieInput {
  movieCounter += 1;
  return {
    title: `Movie ${movieCounter}`,
    releaseYear: 2000,
    genres: ['Drama'],
    director: 'Some Director',
    actors: ['Actor One'],
    description: 'A movie.',
    ...overrides,
  };
}

/** Named seed* so it never collides with the service function createMovie. */
export function seedMovie(owner: AuthUser, overrides: Partial<CreateMovieInput> = {}): Promise<MovieDTO> {
  return createMovie(movieInput(overrides), owner);
}

export function seedReview(
  movieId: string,
  actor: AuthUser,
  rating: number,
  text = 'Worth watching.',
): Promise<ReviewDTO> {
  return createReview(movieId, { rating, text }, actor);
}
