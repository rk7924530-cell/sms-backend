import { ApiError } from "../utils/apiError.js";

// eslint-disable-next-line no-unused-vars
const errorMiddleware = (err, req, res, next) => {
  // Normalise Mongoose CastError (invalid ObjectId) into a readable 400
  if (err.name === "CastError" && err.kind === "ObjectId") {
    err = new ApiError(400, "Invalid ID format");
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {}).join(", ");
    err = new ApiError(409, `Duplicate value for field: ${field}`);
  }

  // Mongoose validation errors
  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors)
      .map((e) => e.message)
      .join(", ");
    err = new ApiError(400, messages);
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal Server Error";

  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

export { errorMiddleware };
