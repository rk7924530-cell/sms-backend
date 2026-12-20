/**
 * Wraps an async route handler and forwards any thrown errors to Express's
 * next() so the global error middleware can handle them.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export { asyncHandler };
