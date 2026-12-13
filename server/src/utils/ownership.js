const ApiError = require('./ApiError');

/**
 * Verify a resource exists and belongs to the authenticated user.
 */
function assertOwnership(resource, userId, resourceName = 'Resource') {
  if (!resource) {
    throw new ApiError(404, 'NOT_FOUND', `${resourceName} not found`);
  }

  if (resource.userId.toString() !== userId.toString()) {
    throw new ApiError(403, 'FORBIDDEN', `You do not have access to this ${resourceName.toLowerCase()}`);
  }
}

module.exports = { assertOwnership };
