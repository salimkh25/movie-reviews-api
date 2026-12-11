import type { Request, Response } from 'express';
import * as authService from './auth.service';
import { listReviewsByUser } from '../reviews/reviews.service';

export async function register(req: Request, res: Response): Promise<void> {
  res.status(201).json(await authService.register(req.body));
}

export async function login(req: Request, res: Response): Promise<void> {
  res.json(await authService.login(req.body));
}

export async function me(req: Request, res: Response): Promise<void> {
  res.json(await authService.getCurrentUser(req.user!.id));
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  res.json(await authService.changePassword(req.user!.id, req.body));
}

export async function logout(req: Request, res: Response): Promise<void> {
  await authService.logout(req.user!.id);
  res.status(204).end();
}

export async function deleteAccount(req: Request, res: Response): Promise<void> {
  await authService.deleteOwnAccount(req.user!, req.body.password);
  res.status(204).end();
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  res.json(await authService.updateProfile(req.user!.id, req.body));
}

export async function myReviews(req: Request, res: Response): Promise<void> {
  res.json(await listReviewsByUser(req.user!.id, req.valid.query));
}
