/**
 * Helpers that turn database documents into plain JSON objects for the API.
 * They hide internal fields and add values derived from the stored data.
 */

export const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/** Stock status is derived, never stored, so it can not go out of date. */
export function stockStatusOf(product) {
  if (product.quantity <= 0) return 'out';
  if (product.quantity <= product.reorderLevel) return 'low';
  return 'ok';
}

export function presentProduct(doc) {
  const json = doc.toJSON();
  json.quantity = round2(json.quantity);
  json.stockStatus = stockStatusOf(json);
  json.stockValue = round2(json.quantity * json.costPrice);
  json.stockValueRetail = round2(json.quantity * json.sellingPrice);
  return json;
}

export function presentMovement(doc) {
  const json = doc.toJSON();
  json.quantity = round2(json.quantity);
  json.delta = round2(json.delta);
  json.balanceAfter = round2(json.balanceAfter);

  // When the product is populated it is a full document. Keep only a small summary.
  if (json.product && typeof json.product === 'object') {
    json.product = {
      id: json.product.id,
      name: json.product.name,
      sku: json.product.sku,
      unit: json.product.unit,
    };
  }
  return json;
}
