const authService = require('../services/auth.service');
const { sendSuccess } = require('../utils/apiResponse');

async function register(req, res, next) {
  try {
    const result = await authService.registerUser(req.body);
    return sendSuccess(res, 201, 'Account created successfully', result);
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.loginUser(req.body);
    return sendSuccess(res, 200, 'Login successful', result);
  } catch (err) {
    return next(err);
  }
}

async function getMe(req, res) {
  return sendSuccess(res, 200, 'Authenticated user fetched', {
    user: req.user.toJSON(),
  });
}

module.exports = { register, login, getMe };
