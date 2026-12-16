import { z } from 'zod';
import { UNITS } from '../models/Product.js';

const emptyToUndefined = (schema) =>
  z.preprocess((value) => (value === '' || value === null ? undefined : value), schema);

const nameField = z
  .string({ error: 'Product name is required.' })
  .trim()
  .min(1, 'Product name is required.')
  .max(80, 'Product name must be at most 80 characters.');

const skuField = z
  .string({ error: 'SKU is required.' })
  .trim()
  .min(1, 'SKU is required.')
  .max(32, 'SKU must be at most 32 characters.')
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, 'SKU can use letters, numbers, dashes and underscores only.')
  .transform((value) => value.toUpperCase());

const categoryField = z
  .string({ error: 'Category is required.' })
  .trim()
  .min(1, 'Category is required.')
  .max(40, 'Category must be at most 40 characters.');

const unitField = z.enum(UNITS, { error: `Unit must be one of: ${UNITS.join(', ')}.` });

const moneyField = z
  .number({ error: 'Enter a number.' })
  .min(0, 'Price cannot be negative.')
  .max(1_000_000_000, 'Price is too large.');

const quantityField = z
  .number({ error: 'Enter a number.' })
  .min(0, 'Quantity cannot be negative.')
  .max(100_000_000, 'Quantity is too large.');

export const createProductSchema = z.object({
  name: nameField,
  sku: skuField,
  category: categoryField.optional().default('General'),
  unit: unitField.optional().default('pcs'),
  costPrice: moneyField.optional().default(0),
  sellingPrice: moneyField.optional().default(0),
  quantity: quantityField.optional().default(0),
  reorderLevel: quantityField.optional().default(5),
  supplier: z.string().trim().max(80, 'Supplier must be at most 80 characters.').optional().default(''),
  note: z.string().trim().max(500, 'Note must be at most 500 characters.').optional().default(''),
});

// Quantity is not editable here. Stock changes go through movements so that
// every change has an audit record.
export const updateProductSchema = z
  .object({
    name: nameField.optional(),
    sku: skuField.optional(),
    category: categoryField.optional(),
    unit: unitField.optional(),
    costPrice: moneyField.optional(),
    sellingPrice: moneyField.optional(),
    reorderLevel: quantityField.optional(),
    supplier: z.string().trim().max(80, 'Supplier must be at most 80 characters.').optional(),
    note: z.string().trim().max(500, 'Note must be at most 500 characters.').optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    error: 'Send at least one field to update.',
  });

export const listProductsQuerySchema = z.object({
  search: z.string().trim().max(60, 'Search text is too long.').optional().default(''),
  category: emptyToUndefined(z.string().trim().max(40).optional()),
  stockStatus: emptyToUndefined(
    z.enum(['all', 'ok', 'low', 'out'], { error: 'Stock status must be all, ok, low or out.' }).optional().default('all'),
  ),
  sort: emptyToUndefined(
    z
      .enum(['name', '-name', 'quantity', '-quantity', 'value', '-value', 'updatedAt', '-updatedAt', 'createdAt', '-createdAt'], {
        error: 'Unknown sort option.',
      })
      .optional()
      .default('-updatedAt'),
  ),
});

export const idParamSchema = z.object({
  id: z.string({ error: 'Id is required.' }).regex(/^[0-9a-fA-F]{24}$/, 'Invalid id.'),
});
