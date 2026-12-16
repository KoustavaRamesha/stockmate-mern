import { Router } from 'express';
import { list } from '../controllers/movement.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listMovementsQuerySchema } from '../validators/movement.schema.js';

const router = Router();

router.get('/', requireAuth, validate(listMovementsQuerySchema, 'query'), list);

export default router;
