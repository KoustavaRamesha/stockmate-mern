import {
  createProduct,
  deleteProduct,
  getProduct,
  listCategories,
  listProducts,
  updateProduct,
} from '../services/product.service.js';
import { presentProduct } from '../utils/present.js';

export async function list(req, res) {
  const products = await listProducts(req.user._id, req.valid.query);
  res.json({ products, total: products.length });
}

export async function categories(req, res) {
  const items = await listCategories(req.user._id);
  res.json({ categories: items });
}

export async function getOne(req, res) {
  const product = await getProduct(req.user._id, req.valid.params.id);
  res.json({ product: presentProduct(product) });
}

export async function create(req, res) {
  const product = await createProduct(req.user._id, req.valid.body);
  res.status(201).json({ product: presentProduct(product) });
}

export async function update(req, res) {
  const product = await updateProduct(req.user._id, req.valid.params.id, req.valid.body);
  res.json({ product: presentProduct(product) });
}

export async function remove(req, res) {
  await deleteProduct(req.user._id, req.valid.params.id);
  res.status(204).send();
}
