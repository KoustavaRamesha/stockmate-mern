import { Router } from 'express';
import {
  categories,
  create,
  getOne,
  list,
  remove,
  update,
} from '../controllers/product.controller.js';
import { createForProduct } from '../controllers/movement.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createProductSchema,
  idParamSchema,
  listProductsQuerySchema,
  updateProductSchema,
} from '../validators/product.schema.js';
import { movementSchema } from '../validators/movement.schema.js';

const router = Router();

// Every product route needs a logged-in user. Services scope data by req.user._id.
router.use(requireAuth);

router
  .route('/')
  .get(validate(listProductsQuerySchema, 'query'), list)
  .post(validate(createProductSchema), create);

// Static path first, so "categories" is not treated as an :id.
router.get('/categories', categories);

router
  .route('/:id')
  .all(validate(idParamSchema, 'params'))
  .get(getOne)
  .patch(validate(updateProductSchema), update)
  .delete(remove);

router.post(
  '/:id/movements',
  validate(idParamSchema, 'params'),
  validate(movementSchema),
  createForProduct,
);

export default router;
