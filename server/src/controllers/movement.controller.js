import { recordMovement, listMovements } from '../services/stock.service.js';
import { presentMovement, presentProduct } from '../utils/present.js';

/** POST /api/products/:id/movements */
export async function createForProduct(req, res) {
  const { product, movement } = await recordMovement(
    req.user._id,
    req.valid.params.id,
    req.valid.body,
  );
  res.status(201).json({
    movement: presentMovement(movement),
    product: presentProduct(product),
  });
}

/** GET /api/movements */
export async function list(req, res) {
  const movements = await listMovements(req.user._id, req.valid.query);
  res.json({ movements });
}
