import type { Request, Response } from 'express';
import * as usersService from './users.service';

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await usersService.listUsers(req.valid.query));
}

export async function getOne(req: Request, res: Response): Promise<void> {
  res.json(await usersService.getUserById(req.valid.params.id));
}

export async function updateRole(req: Request, res: Response): Promise<void> {
  res.json(await usersService.updateUserRole(req.user!, req.valid.params.id, req.body.role));
}

export async function remove(req: Request, res: Response): Promise<void> {
  await usersService.deleteUser(req.user!, req.valid.params.id);
  res.status(204).end();
}
