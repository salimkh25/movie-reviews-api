/**
 * Fills the database with demo data: 3 users (one admin), 8 movies and their reviews.
 * Everything goes through the services, so ratings are calculated exactly as in the API.
 * WIPES the users, movies and reviews collections first, and refuses to run in production.
 */
import mongoose from 'mongoose';
import { env } from '../src/config/env';
import { connectDb, disconnectDb } from '../src/config/db';
import { register } from '../src/modules/auth/auth.service';
import { User } from '../src/modules/users/user.model';
import { Movie } from '../src/modules/movies/movie.model';
import { Review } from '../src/modules/reviews/review.model';
import { createMovie, listMovies } from '../src/modules/movies/movies.service';
import { createReview } from '../src/modules/reviews/reviews.service';
import type { CreateMovieInput } from '../src/modules/movies/movies.schemas';
import type { AuthUser } from '../src/types/express';

const PASSWORD = 'password123';

const MOVIES: CreateMovieInput[] = [
  { title: 'The Matrix', releaseYear: 1999, genres: ['Sci-Fi', 'Action'], director: 'Lana Wachowski', actors: ['Keanu Reeves', 'Carrie-Anne Moss', 'Laurence Fishburne'], description: 'A hacker learns that reality is a simulation and joins the rebellion against its machine overlords.' },
  { title: 'Inception', releaseYear: 2010, genres: ['Sci-Fi', 'Thriller'], director: 'Christopher Nolan', actors: ['Leonardo DiCaprio', 'Joseph Gordon-Levitt', 'Elliot Page'], description: 'A thief who steals secrets through dreams is asked to plant an idea instead.' },
  { title: 'Heat', releaseYear: 1995, genres: ['Crime', 'Thriller'], director: 'Michael Mann', actors: ['Al Pacino', 'Robert De Niro'], description: 'A detective and a master thief circle each other across Los Angeles.' },
  { title: 'Spirited Away', releaseYear: 2001, genres: ['Animation', 'Fantasy', 'Family'], director: 'Hayao Miyazaki', actors: ['Rumi Hiiragi', 'Miyu Irino'], description: 'A girl wanders into a world of spirits and must work in a bathhouse to free her parents.' },
  { title: 'The Godfather', releaseYear: 1972, genres: ['Crime', 'Drama'], director: 'Francis Ford Coppola', actors: ['Marlon Brando', 'Al Pacino'], description: 'The ageing head of a crime family hands control to his reluctant son.' },
  { title: 'Parasite', releaseYear: 2019, genres: ['Thriller', 'Drama', 'Comedy'], director: 'Bong Joon-ho', actors: ['Song Kang-ho', 'Choi Woo-shik'], description: 'A poor family schemes its way into the household of a wealthy one.' },
  { title: 'Mad Max: Fury Road', releaseYear: 2015, genres: ['Action', 'Adventure', 'Sci-Fi'], director: 'George Miller', actors: ['Tom Hardy', 'Charlize Theron'], description: 'In a desert wasteland, a drifter and a rebel warrior flee a tyrant.' },
  { title: 'Get Out', releaseYear: 2017, genres: ['Horror', 'Mystery', 'Thriller'], director: 'Jordan Peele', actors: ['Daniel Kaluuya', 'Allison Williams'], description: "A young man's visit to his girlfriend's family turns sinister." },
];

// [movie index, user index, rating, text]
const REVIEWS: [number, number, number, string][] = [
  [0, 1, 9, 'Still feels fresh. The lobby scene is unbeatable.'],
  [0, 2, 8, 'Great ideas, some dialogue has aged.'],
  [0, 0, 10, 'A genre-defining classic.'],
  [1, 1, 9, 'Layered, loud and clever. Needs a second watch.'],
  [1, 2, 7, 'Impressive, but the exposition drags.'],
  [2, 0, 9, 'The diner scene alone is worth it.'],
  [2, 2, 8, 'Long, tense and beautifully shot.'],
  [3, 1, 10, 'Magical from start to finish.'],
  [3, 2, 9, 'Gorgeous animation and a lovely story.'],
  [4, 0, 10, 'Every scene is iconic.'],
  [4, 1, 9, 'Slow burn, worth every minute.'],
  [5, 1, 9, 'Funny and then suddenly not. Brilliant.'],
  [5, 2, 10, 'The best film of its year.'],
  [6, 0, 8, 'Two hours of controlled chaos.'],
  [7, 2, 8, 'Smart and genuinely unsettling.'],
];

async function main(): Promise<void> {
  if (env.NODE_ENV === 'production') throw new Error('seed:sample refuses to run with NODE_ENV=production');
  await connectDb(env.MONGODB_URI);
  console.log(`Seeding ${mongoose.connection.name} (existing users, movies and reviews will be deleted)...`);
  await Promise.all([User.deleteMany({}), Movie.deleteMany({}), Review.deleteMany({})]);
  await Promise.all([User.init(), Movie.init(), Review.init()]);

  const users: AuthUser[] = [];
  for (const [username, role] of [['admin_demo', 'admin'], ['alice', 'user'], ['bob', 'user']] as const) {
    const { user } = await register({ username, email: `${username}@example.com`, password: PASSWORD });
    if (role === 'admin') await User.updateOne({ _id: user.id }, { role });
    users.push({ id: user.id, role, username });
  }

  const movieIds: string[] = [];
  for (const [i, movie] of MOVIES.entries()) {
    movieIds.push((await createMovie(movie, users[i % users.length])).id);
  }
  for (const [movieIndex, userIndex, rating, text] of REVIEWS) {
    await createReview(movieIds[movieIndex], { rating, text }, users[userIndex]);
  }

  console.log(`Created ${users.length} users, ${movieIds.length} movies, ${REVIEWS.length} reviews.`);
  console.log(`Log in as admin_demo@example.com, alice@example.com or bob@example.com with password "${PASSWORD}".`);
  const top = await listMovies({ page: 1, limit: 3, sort: '-averageRating' });
  console.log('Top rated:', top.data.map((m) => `${m.title} (${m.averageRating}, ${m.reviewCount} reviews)`).join('; '));
  await disconnectDb();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDb();
  process.exit(1);
});
