const dashboardService = require('../services/dashboard.service');
const { sendSuccess } = require('../utils/apiResponse');

async function getSummary(req, res, next) {
  try {
    const summary = await dashboardService.getDashboardSummary(req.user._id, req.query.days);
    return sendSuccess(res, 200, 'Dashboard summary fetched successfully', summary);
  } catch (err) {
    return next(err);
  }
}

module.exports = { getSummary };
