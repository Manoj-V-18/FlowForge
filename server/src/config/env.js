const dotenv = require('dotenv');

dotenv.config();

const NODE_ENV = process.env.NODE_ENV || 'development';
const isTest = NODE_ENV === 'test';

const MONGO_URI = isTest
  ? process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/flowforge_test'
  : process.env.MONGO_URI;

const JWT_SECRET = process.env.JWT_SECRET;

if (!MONGO_URI) {
  throw new Error('Missing required environment variable: MONGO_URI');
}

if (!JWT_SECRET) {
  throw new Error('Missing required environment variable: JWT_SECRET');
}

module.exports = {
  NODE_ENV,
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI,
  JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || process.env.SMTP_USER || '',
};
