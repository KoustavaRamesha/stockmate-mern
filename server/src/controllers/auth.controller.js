import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const BCRYPT_ROUNDS = 10;

function issueToken(user) {
  return jwt.sign({ sub: user._id.toString() }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function duplicateEmailError() {
  return new AppError(409, 'An account with this email already exists.', {
    email: 'This email is already registered.',
  });
}

export async function register(req, res) {
  const { name, email, password } = req.valid.body;

  const existing = await User.findOne({ email });
  if (existing) throw duplicateEmailError();

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  let user;
  try {
    user = await User.create({ name, email, passwordHash });
  } catch (err) {
    // Handle the race where two requests register the same email at once.
    if (err?.code === 11000) throw duplicateEmailError();
    throw err;
  }

  res.status(201).json({ user: user.toJSON(), token: issueToken(user) });
}

export async function login(req, res) {
  const { email, password } = req.valid.body;

  // The same message and status for unknown email and wrong password,
  // so the API does not reveal which emails have accounts.
  const invalid = new AppError(401, 'Invalid email or password.');

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) throw invalid;

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) throw invalid;

  res.json({ user: user.toJSON(), token: issueToken(user) });
}

export async function me(req, res) {
  res.json({ user: req.user.toJSON() });
}
