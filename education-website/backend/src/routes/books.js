const express = require('express');
const { body, param, validationResult } = require('express-validator');
const Book = require('../models/Book');
const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const list = await Book.find().sort({ title: 1 });
    res.json({ success: true, data: list });
  } catch (e) {
    next(e);
  }
});

router.get('/:id', [param('id').isMongoId()], async (req, res, next) => {
  try {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ success: false, message: 'Invalid id' });
    }
    const doc = await Book.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }
    res.json({ success: true, data: doc });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('author').trim().notEmpty().withMessage('Author is required'),
    body('category').trim().notEmpty().withMessage('Category is required'),
    body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
    body('stock_quantity').optional().isInt({ min: 0 }).withMessage('Stock quantity must be a non-negative integer'),
    body('isbn').optional().trim(),
    body('publisher').optional().trim(),
    body('year').optional().custom((value) => {
      if (value === undefined || value === null || value === '') return true;
      const yearNum = Number(value);
      if (isNaN(yearNum) || yearNum < 1900 || yearNum > 3000) {
        throw new Error('Year must be between 1900 and 3000');
      }
      return true;
    }),
    body('description').optional().trim(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      // Remove undefined fields to avoid MongoDB validation errors
      const bookData = { ...req.body };
      Object.keys(bookData).forEach(key => {
        if (bookData[key] === undefined || bookData[key] === '') {
          delete bookData[key];
        }
      });

      const doc = await Book.create(bookData);
      res.status(201).json({ success: true, data: doc });
    } catch (e) {
      // Handle MongoDB validation errors
      if (e.name === 'ValidationError') {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: Object.keys(e.errors).map(key => ({
            path: key,
            msg: e.errors[key].message,
          })),
        });
      }
      next(e);
    }
  }
);

router.put(
  '/:id',
  [param('id').isMongoId()],
  [
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('author').optional().trim().notEmpty().withMessage('Author cannot be empty'),
    body('category').optional().trim().notEmpty().withMessage('Category cannot be empty'),
    body('price').optional().isFloat({ min: 0 }).withMessage('Price must be a positive number'),
    body('stock_quantity').optional().isInt({ min: 0 }).withMessage('Stock quantity must be a non-negative integer'),
    body('isbn').optional().trim(),
    body('publisher').optional().trim(),
    body('year').optional().custom((value) => {
      if (value === undefined || value === null || value === '') return true;
      const yearNum = Number(value);
      if (isNaN(yearNum) || yearNum < 1900 || yearNum > 3000) {
        throw new Error('Year must be between 1900 and 3000');
      }
      return true;
    }),
    body('description').optional().trim(),
  ],
  async (req, res, next) => {
    try {
      const v = validationResult(req);
      if (!v.isEmpty()) {
        return res.status(400).json({ success: false, errors: v.array() });
      }

      // Remove undefined fields
      const updateData = { ...req.body };
      Object.keys(updateData).forEach(key => {
        if (updateData[key] === undefined || updateData[key] === '') {
          delete updateData[key];
        }
      });

      const doc = await Book.findByIdAndUpdate(req.params.id, updateData, {
        new: true,
        runValidators: true,
      });
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Book not found' });
      }
      res.json({ success: true, data: doc });
    } catch (e) {
      // Handle MongoDB validation errors
      if (e.name === 'ValidationError') {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: Object.keys(e.errors).map(key => ({
            path: key,
            msg: e.errors[key].message,
          })),
        });
      }
      next(e);
    }
  }
);

router.delete('/:id', [param('id').isMongoId()], async (req, res, next) => {
  try {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ success: false, message: 'Invalid id' });
    }
    const doc = await Book.findByIdAndDelete(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }
    res.json({ success: true, message: 'Deleted' });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
