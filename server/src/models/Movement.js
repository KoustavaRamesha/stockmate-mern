import mongoose from 'mongoose';

export const MOVEMENT_TYPES = ['in', 'out', 'adjust'];

/**
 * A movement is one stock change: goods received (in), goods removed (out),
 * or a stock count correction (adjust). Product.quantity always holds the
 * current balance; this log records each change and the balance after it.
 */
const movementSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    type: { type: String, enum: MOVEMENT_TYPES, required: true },
    quantity: { type: Number, required: true, min: 0 },
    // Signed change that was applied to the product quantity.
    delta: { type: Number, required: true },
    balanceAfter: { type: Number, required: true, min: 0 },
    note: { type: String, trim: true, maxlength: 200, default: '' },
  },
  { timestamps: true },
);

movementSchema.index({ owner: 1, createdAt: -1 });
movementSchema.index({ owner: 1, product: 1 });

movementSchema.set('toJSON', {
  transform(_doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.owner;
    return ret;
  },
});

export const Movement = mongoose.model('Movement', movementSchema);
