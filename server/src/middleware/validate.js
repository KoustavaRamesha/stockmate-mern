import { AppError } from '../utils/AppError.js';

/**
 * Validate one part of the request ("body", "query" or "params") with a Zod schema.
 * Valid data goes to req.valid[source]. On failure the error handler returns 400
 * with a message and a field map for the form.
 *
 * We do not write to req.query because Express 5 makes it a read-only getter.
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_form';
        if (!fields[key]) fields[key] = issue.message;
      }
      const message = result.error.issues[0]?.message || 'Some fields are invalid.';
      throw new AppError(400, message, fields);
    }
    req.valid = { ...req.valid, [source]: result.data };
    next();
  };
}
