const express = require('express');
const mongoose = require('mongoose');
const { body, param, validationResult } = require('express-validator');
const Order = require('../models/Order');
const Book = require('../models/Book');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

function isTransactionUnsupportedError(error) {
  return error && (error.code === 20 || error.codeName === 'IllegalOperation');
}

async function populateOrder(order) {
  await order.populate('items.book_id');
  await order.populate('user_id', 'username email');
  return order;
}

async function createOrderWithTransaction({ userId, items, status }) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const lineItems = [];
    let total = 0;

    for (const line of items) {
      const book = await Book.findById(line.book_id).session(session);
      if (!book) {
        const err = new Error(`Book not found: ${line.book_id}`);
        err.statusCode = 400;
        throw err;
      }
      if (book.stock_quantity < line.quantity) {
        const err = new Error(`Insufficient stock for "${book.title}"`);
        err.statusCode = 400;
        throw err;
      }

      const priceAtPurchase = book.price;
      total += priceAtPurchase * line.quantity;
      book.stock_quantity -= line.quantity;
      await book.save({ session });

      lineItems.push({
        book_id: book._id,
        quantity: line.quantity,
        price_at_purchase: priceAtPurchase,
      });
    }

    const [order] = await Order.create(
      [
        {
          user_id: userId,
          total_amount: total,
          status,
          items: lineItems,
        },
      ],
      { session }
    );

    await session.commitTransaction();
    return populateOrder(order);
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    await session.endSession();
  }
}

async function createOrderWithoutTransaction({ userId, items, status }) {
  const lineItems = [];
  const reservedBooks = [];
  let total = 0;

  try {
    for (const line of items) {
      const book = await Book.findOneAndUpdate(
        {
          _id: line.book_id,
          stock_quantity: { $gte: line.quantity },
        },
        { $inc: { stock_quantity: -line.quantity } },
        { new: true }
      );

      if (!book) {
        const existingBook = await Book.findById(line.book_id);
        const err = new Error(
          existingBook
            ? `Insufficient stock for "${existingBook.title}"`
            : `Book not found: ${line.book_id}`
        );
        err.statusCode = 400;
        throw err;
      }

      reservedBooks.push({ bookId: book._id, quantity: line.quantity });

      const priceAtPurchase = book.price;
      total += priceAtPurchase * line.quantity;
      lineItems.push({
        book_id: book._id,
        quantity: line.quantity,
        price_at_purchase: priceAtPurchase,
      });
    }

    const order = await Order.create({
      user_id: userId,
      total_amount: total,
      status,
      items: lineItems,
    });

    return populateOrder(order);
  } catch (error) {
    await Promise.all(
      reservedBooks.map((item) =>
        Book.updateOne({ _id: item.bookId }, { $inc: { stock_quantity: item.quantity } })
      )
    );
    throw error;
  }
}

router.get('/', async (req, res, next) => {
  try {
    const filter = req.userId ? { user_id: req.userId } : {};
    const list = await Order.find(filter)
      .populate('items.book_id')
      .populate('user_id', 'username email')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: list });
  } catch (e) {
    next(e);
  }
});

router.get('/:id', requireAuth, [param('id').isMongoId()], async (req, res, next) => {
  try {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ success: false, message: 'Invalid id' });
    }
    const doc = await Order.findById(req.params.id)
      .populate('items.book_id')
      .populate('user_id', 'username email');
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    const ownerId = doc.user_id._id ? doc.user_id._id.toString() : doc.user_id.toString();
    const isOwner = ownerId === req.userId;
    const isStaff = ['moderator', 'admin'].includes(req.userRole);
    if (!isOwner && !isStaff) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    res.json({ success: true, data: doc });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/',
  requireAuth,
  [
    body('items').isArray({ min: 1 }),
    body('items.*.book_id').isMongoId(),
    body('items.*.quantity').isInt({ min: 1 }),
    body('status').optional().isIn(['pending', 'completed', 'cancelled']),
  ],
  async (req, res, next) => {
    try {
      const v = validationResult(req);
      if (!v.isEmpty()) {
        return res.status(400).json({ success: false, errors: v.array() });
      }
      const input = {
        userId: req.userId,
        items: req.body.items,
        status: req.body.status || 'completed',
      };

      let order;
      try {
        order = await createOrderWithTransaction(input);
      } catch (error) {
        if (!isTransactionUnsupportedError(error)) {
          throw error;
        }
        order = await createOrderWithoutTransaction(input);
      }

      res.status(201).json({ success: true, data: order });
    } catch (e) {
      next(e);
    }
  }
);

router.patch(
  '/:id/status',
  [param('id').isMongoId(), body('status').isIn(['pending', 'completed', 'cancelled'])],
  async (req, res, next) => {
    try {
      const v = validationResult(req);
      if (!v.isEmpty()) {
        return res.status(400).json({ success: false, errors: v.array() });
      }
      const doc = await Order.findByIdAndUpdate(
        req.params.id,
        { status: req.body.status },
        { new: true, runValidators: true }
      )
        .populate('items.book_id')
        .populate('user_id', 'username email');
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Order not found' });
      }
      res.json({ success: true, data: doc });
    } catch (e) {
      next(e);
    }
  }
);

module.exports = router;
