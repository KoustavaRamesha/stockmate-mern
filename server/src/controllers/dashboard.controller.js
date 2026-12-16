import { getSummary } from '../services/dashboard.service.js';

/** GET /api/dashboard/summary */
export async function summary(req, res) {
  const data = await getSummary(req.user._id);
  res.json({ summary: data });
}
