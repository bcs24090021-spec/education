const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    total_amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'completed', 'cancelled'],
      default: 'completed',
    },
    items: [
      {
        book_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
        quantity: { type: Number, required: true },
        price_at_purchase: { type: Number, required: true },
      },
    ],
  },
  { timestamps: true }
);

orderSchema.set('toJSON', {
  virtuals: true,
  transform(_doc, ret) {
    ret.total = ret.total_amount;
    ret.created_at = ret.createdAt;
    if (ret.user_id && typeof ret.user_id === 'object') {
      ret.user_email = ret.user_id.email || '';
      ret.user_name = ret.user_id.username || ret.user_id.name || '';
      ret.user_student_id = ret.user_id.studentId || '';
    }
    ret.items = (ret.items || []).map((item) => ({
      ...item,
      title: item.book_id?.title || '',
      price: item.price_at_purchase,
    }));
    return ret;
  },
});

module.exports = mongoose.model('Order', orderSchema);
