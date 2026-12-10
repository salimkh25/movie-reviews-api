import { Movie } from '../../src/modules/movies/movie.model';
import type { AuthUser } from '../../src/types/express';
import { seedMovie } from './factories';

/** Four movies with known ratings for search tests (Heat has no reviews). */
export async function seedSearchMovies(owner: AuthUser): Promise<void> {
  const movies = [
    {
      title: 'The Matrix',
      releaseYear: 1999,
      genres: ['Sci-Fi', 'Action'],
      director: 'Lana Wachowski',
      actors: ['Keanu Reeves', 'Carrie-Anne Moss'],
      rating: 8.7,
      count: 3,
    },
    {
      title: 'Matrix Reloaded',
      releaseYear: 2003,
      genres: ['Sci-Fi', 'Action'],
      director: 'Lana Wachowski',
      actors: ['Laurence Fishburne'],
      rating: 7.2,
      count: 5,
    },
    {
      title: 'Inception',
      releaseYear: 2010,
      genres: ['Sci-Fi', 'Thriller'],
      director: 'Christopher Nolan',
      actors: ['Leonardo DiCaprio'],
      rating: 8.8,
      count: 1,
    },
    {
      title: 'Heat',
      releaseYear: 1995,
      genres: ['Crime'],
      director: 'Michael Mann',
      actors: ['Al Pacino', 'Robert De Niro'],
      rating: null,
      count: 0,
    },
  ] as const;
  for (const { rating, count, ...input } of movies) {
    const movie = await seedMovie(owner, { ...input, genres: [...input.genres], actors: [...input.actors] });
    await Movie.updateOne({ _id: movie.id }, { averageRating: rating, reviewCount: count });
  }
}
