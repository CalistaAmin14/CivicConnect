// An error we throw on purpose, carrying the HTTP status to send back.
// Anything else that is thrown is treated as an unexpected 500.
export class AppError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}
