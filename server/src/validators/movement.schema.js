import { z } from 'zod';

const emptyToUndefined = (schema) =>
  z.preprocess((value) => (value === '' || value === null ? undefined : value), schema);

export const movementSchema = z
  .object({
    type: z.enum(['in', 'out', 'adjust'], { error: 'Type must be in, out or adjust.' }),
    quantity: z
      .number({ error: 'Quantity must be a number.' })
      .min(0, 'Quantity cannot be negative.')
      .max(100_000_000, 'Quantity is too large.'),
    note: z.string().trim().max(200, 'Note must be at most 200 characters.').optional().default(''),
  })
  .superRefine((data, ctx) => {
    if ((data.type === 'in' || data.type === 'out') && data.quantity <= 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['quantity'],
        message: 'Quantity must be greater than 0.',
      });
    }
  });

export const listMovementsQuerySchema = z.object({
  product: emptyToUndefined(
    z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid product id.').optional(),
  ),
  type: emptyToUndefined(z.enum(['in', 'out', 'adjust'], { error: 'Type must be in, out or adjust.' }).optional()),
  limit: z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? undefined : value),
    z.coerce
      .number({ error: 'Limit must be a number.' })
      .int('Limit must be a whole number.')
      .min(1, 'Limit must be at least 1.')
      .max(100, 'Limit must be at most 100.')
      .default(20),
  ),
});
