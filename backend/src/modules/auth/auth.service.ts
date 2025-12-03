import bcrypt from 'bcrypt';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../middlewares/errorHandler';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../../utils/tokens';

const SALT_ROUNDS = 10;

const toPublicUser = (user: { id: string; email: string; username: string | null }) => ({
  id: user.id,
  email: user.email,
  username: user.username,
});

export const registerUser = async (email: string, password: string, username?: string | null) => {
  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    throw new ApiError(409, 'User already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      username,
    },
  });

  const payload = { userId: user.id, email: user.email };
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);

  return { user: toPublicUser(user), accessToken, refreshToken };
};

export const loginUser = async (email: string, password: string) => {
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw new ApiError(401, 'Invalid credentials');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);

  if (!isValid) {
    throw new ApiError(401, 'Invalid credentials');
  }

  const payload = { userId: user.id, email: user.email };
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);

  return { user: toPublicUser(user), accessToken, refreshToken };
};

export const refreshTokens = (refreshToken: string) => {
  try {
    const payload = verifyRefreshToken(refreshToken);
    const newPayload = { userId: payload.userId, email: payload.email };
    const accessToken = generateAccessToken(newPayload);
    const newRefreshToken = generateRefreshToken(newPayload);
    return { accessToken, refreshToken: newRefreshToken };
  } catch (error) {
    throw new ApiError(401, 'Invalid refresh token');
  }
};
