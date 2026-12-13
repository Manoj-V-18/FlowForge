require('dotenv').config();

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'flowforge_jest_test_secret_only';
process.env.JWT_EXPIRES_IN = '1h';
process.env.MONGO_URI_TEST = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/flowforge_test';
