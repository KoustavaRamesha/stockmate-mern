import { Router } from 'express';
import authRoutes from './auth.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import movementRoutes from './movement.routes.js';
import productRoutes from './product.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'stockmate-api' });
});

router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/movements', movementRoutes);
router.use('/dashboard', dashboardRoutes);

export default router;
