import connectDB from "@/lib/db";
import User from "@/models/User";

export async function findUserByEmail(email, { includePassword = false } = {}) {
  await connectDB();
  const query = User.findOne({ email });
  return includePassword ? query.select("+password") : query;
}

export async function findUserById(
  userId,
  { lean = true, includePassword = false } = {},
) {
  await connectDB();
  const query = User.findById(userId).select(
    includePassword ? "+password" : "-password",
  );
  return lean ? query.lean() : query;
}

export async function createUser(userData) {
  await connectDB();
  return User.create(userData);
}
