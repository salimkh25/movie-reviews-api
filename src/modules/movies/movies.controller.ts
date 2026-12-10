import type { Request, Response } from 'express';
import * as moviesService from './movies.service';

export async function create(req: Request, res: Response): Promise<void> {
  res.status(201).json(await moviesService.createMovie(req.body, req.user!));
}

export async function getOne(req: Request, res: Response): Promise<void> {
  res.json(await moviesService.getMovieById(req.valid.params.id));
}

export async function update(req: Request, res: Response): Promise<void> {
  res.json(await moviesService.updateMovie(req.valid.params.id, req.body, req.user!));
}

export async function remove(req: Request, res: Response): Promise<void> {
  await moviesService.deleteMovie(req.valid.params.id, req.user!);
  res.status(204).end();
}

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await moviesService.listMovies(req.valid.query));
}
