const ApiError = require('../utils/ApiError');

/**
 * Validate req[source] against a Zod schema and replace it with parsed data.
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', details));
    }

    req[source] = result.data;
    return next();
  };
}

module.exports = validate;
