import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.ts';
import { authService } from '../services/auth.service.ts';
import { sanitizeUserSelf } from '../utils/helpers.ts';
import {
  validateLoginBody,
  validateRegisterBody,
  validateResetPasswordBody,
  validateVerifyOtpBody,
} from '../validators/auth.validator.ts';

export const authController = {
  async register(req: AuthedRequest, res: Response) {
    const body = validateRegisterBody((req.body || {}) as Record<string, unknown>);
    const result = await authService.register(body, req.ip || 'unknown');
    res.status(201).json(result);
  },

  async verifyOtp(req: AuthedRequest, res: Response) {
    const body = validateVerifyOtpBody((req.body || {}) as Record<string, unknown>);
    const result = await authService.verifyOtp(body);
    res.json(result);
  },

  async resendOtp(req: AuthedRequest, res: Response) {
    const emailOrPhone = typeof req.body?.emailOrPhone === 'string' ? req.body.emailOrPhone : '';
    const result = await authService.resendOtp(emailOrPhone);
    res.json(result);
  },

  async login(req: AuthedRequest, res: Response) {
    const body = validateLoginBody((req.body || {}) as Record<string, unknown>);
    const result = await authService.login(body, req.ip || 'unknown');
    res.json(result);
  },

  async demoMember(_req: AuthedRequest, res: Response) {
    const result = await authService.loginDemoMember();
    res.json(result);
  },

  async requestReset(req: AuthedRequest, res: Response) {
    const emailOrPhone = typeof req.body?.emailOrPhone === 'string' ? req.body.emailOrPhone : '';
    const result = await authService.requestPasswordReset(emailOrPhone);
    res.json(result);
  },

  async resetPassword(req: AuthedRequest, res: Response) {
    const body = validateResetPasswordBody((req.body || {}) as Record<string, unknown>);
    const result = await authService.resetPassword(body);
    res.json(result);
  },

  async logout(req: AuthedRequest, res: Response) {
    const result = await authService.logout(req.rawToken, req.authUser);
    res.json(result);
  },

  me(req: AuthedRequest, res: Response) {
    if (!req.authUser) {
      res.json({ user: null, isAdminSession: false });
      return;
    }
    res.json({
      user: sanitizeUserSelf(req.authUser),
      isAdminSession: Boolean(req.authPayload?.isAdminSession),
    });
  },
};
