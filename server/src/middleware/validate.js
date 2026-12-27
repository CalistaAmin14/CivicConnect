// Parses req.body with a Zod schema. On success req.body is replaced with the clean,
// typed data (trimmed, lower-cased, unknown fields stripped). On failure Zod throws a
// ZodError, which the error handler turns into a 400 with per-field messages.
export function validateBody(schema) {
  return (req, _res, next) => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
}
