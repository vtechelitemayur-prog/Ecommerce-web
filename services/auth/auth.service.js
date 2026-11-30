import { signAccessToken, signRefreshToken } from "@/lib/jwt";

export function issueAuthTokens(user) {
  const userId = user.id || user._id;
  return {
    accessToken: signAccessToken({
      userId,
      role: user.role,
      email: user.email,
      name: user.name,
    }),
    refreshToken: signRefreshToken({ userId }),
  };
}
