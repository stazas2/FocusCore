import { Router } from 'express';
import { loginSchema, refreshSchema, registerSchema } from './auth.schemas';
import { loginUser, refreshTokens, registerUser } from './auth.service';

export const authRouter = Router();

authRouter.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const result = await registerUser(data.email, data.password, data.username);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const result = await loginUser(data.email, data.password);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const data = refreshSchema.parse(req.body);
    const result = refreshTokens(data.refreshToken);
    res.json(result);
  } catch (error) {
    next(error);
  }
});
