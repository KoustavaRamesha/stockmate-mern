import mongoose from 'mongoose';

export const UNITS = ['pcs', 'kg', 'g', 'l', 'ml', 'box', 'pack', 'dozen'];

const productSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 32 },
    category: { type: String, required: true, trim: true, maxlength: 40, default: 'General' },
    unit: { type: String, enum: UNITS, default: 'pcs' },
    costPrice: { type: Number, min: 0, default: 0 },
    sellingPrice: { type: Number, min: 0, default: 0 },
    quantity: { type: Number, min: 0, default: 0 },
    reorderLevel: { type: Number, min: 0, default: 5 },
    supplier: { type: String, trim: true, maxlength: 80, default: '' },
    note: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true },
);

// One SKU per owner. Two different shop owners can use the same SKU.
productSchema.index({ owner: 1, sku: 1 }, { unique: true });
productSchema.index({ owner: 1, category: 1 });

productSchema.set('toJSON', {
  transform(_doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.owner;
    return ret;
  },
});

export const Product = mongoose.model('Product', productSchema);
