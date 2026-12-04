import { Router } from 'express';
import { authController } from '../controllers/auth.controller.ts';
import { optionalAuth } from '../middlewares/auth.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

export const authRouter = Router();

authRouter.post('/register', asyncHandler(authController.register));
authRouter.post('/verify-otp', asyncHandler(authController.verifyOtp));
authRouter.post('/resend-otp', asyncHandler(authController.resendOtp));
authRouter.post('/login', asyncHandler(authController.login));
authRouter.post('/demo-member', asyncHandler(authController.demoMember));
authRouter.post('/request-reset', asyncHandler(authController.requestReset));
authRouter.post('/reset-password', asyncHandler(authController.resetPassword));
authRouter.post('/logout', optionalAuth, asyncHandler(authController.logout));
authRouter.get('/me', optionalAuth, authController.me);
