import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

type JwtPayload = {
  userId: string;
  email: string;
};

const buildOptions = (expiresIn: string): SignOptions => ({
  expiresIn: expiresIn as SignOptions['expiresIn'],
});

export const generateAccessToken = (payload: JwtPayload) =>
  jwt.sign(payload, env.JWT_ACCESS_SECRET, buildOptions(env.JWT_ACCESS_TTL));

export const generateRefreshToken = (payload: JwtPayload) =>
  jwt.sign(payload, env.JWT_REFRESH_SECRET, buildOptions(env.JWT_REFRESH_TTL));

export const verifyAccessToken = (token: string): JwtPayload => {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
};

export const verifyRefreshToken = (token: string): JwtPayload => {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtPayload;
};
