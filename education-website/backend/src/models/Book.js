const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    author: { type: String, required: true },
    category: { type: String, required: true },
    price: { type: Number, required: true },
    stock_quantity: { type: Number, required: true, default: 0 },
    isbn: { type: String, default: '' },
    publisher: { type: String, default: '' },
    year: { type: Number, min: 1900, max: 3000 },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Book', bookSchema);
