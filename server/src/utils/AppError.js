/**
 * An error that the API should show to the client.
 * statusCode is the HTTP status. fields maps field names to messages for forms.
 */
export class AppError extends Error {
  constructor(statusCode, message, fields) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.fields = fields;
    this.isOperational = true;
  }
}
