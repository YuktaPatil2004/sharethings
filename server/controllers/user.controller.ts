import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.ts';
import { userService } from '../services/user.service.ts';
import { validateUpdateProfileBody } from '../validators/user.validator.ts';

export const userController = {
  async getPublicProfile(req: AuthedRequest, res: Response) {
    const result = await userService.getPublicProfile(String(req.params.id));
    res.json(result);
  },

  async updateMe(req: AuthedRequest, res: Response) {
    const updates = validateUpdateProfileBody((req.body || {}) as Record<string, unknown>);
    const result = await userService.updateMe(req.authUser!, updates);
    res.json(result);
  },

  async exportMyData(req: AuthedRequest, res: Response) {
    const result = await userService.exportMyData(req.authUser!);
    res.json(result);
  },

  async requestDeletion(req: AuthedRequest, res: Response) {
    const result = await userService.requestDeletion(req.authUser!, req.rawToken);
    res.json(result);
  },
};
