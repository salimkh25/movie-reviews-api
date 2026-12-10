import type { Request, Response } from 'express';
import * as reviewsService from './reviews.service';

export async function listForMovie(req: Request, res: Response): Promise<void> {
  res.json(await reviewsService.listReviewsForMovie(req.valid.params.movieId, req.valid.query));
}

export async function create(req: Request, res: Response): Promise<void> {
  res.status(201).json(await reviewsService.createReview(req.valid.params.movieId, req.body, req.user!));
}

export async function getOne(req: Request, res: Response): Promise<void> {
  res.json(await reviewsService.getReviewById(req.valid.params.id));
}

export async function update(req: Request, res: Response): Promise<void> {
  res.json(await reviewsService.updateReview(req.valid.params.id, req.body, req.user!));
}

export async function remove(req: Request, res: Response): Promise<void> {
  await reviewsService.deleteReview(req.valid.params.id, req.user!);
  res.status(204).end();
}
