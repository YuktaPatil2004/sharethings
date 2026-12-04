import { Router } from 'express';
import { userController } from '../controllers/user.controller.ts';
import { requireAuth } from '../middlewares/auth.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

export const userRouter = Router();

userRouter.get('/:id/public', asyncHandler(userController.getPublicProfile));
userRouter.patch('/me', requireAuth, asyncHandler(userController.updateMe));
userRouter.post('/me/export', requireAuth, asyncHandler(userController.exportMyData));
userRouter.post('/me/delete-request', requireAuth, asyncHandler(userController.requestDeletion));
