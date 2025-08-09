const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { body, validationResult } = require('express-validator');
const nodemailer = require('nodemailer');
const csv = require('csv-writer').createObjectCsvWriter;

// Load environment variables
dotenv.config();

const app = express();

// CORS configuration
app.use(cors({
  origin: 'http://localhost:3000',
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Middleware for parsing JSON bodies
app.use(express.json());

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// In-memory storage
let inMemoryStorage = [];

// Helper function to analyze sentiment
const analyzeSentiment = (rating, comment) => {
  if (rating >= 4) return 'positive';
  if (rating <= 2) return 'negative';
  return 'neutral';
};

// Helper function to determine priority
const determinePriority = (rating, sentiment) => {
  if (rating <= 2 || sentiment === 'negative') return 'high';
  if (rating === 3 || sentiment === 'neutral') return 'medium';
  return 'low';
};

// Validation middleware
const validateFeedback = [
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email address'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').trim().isLength({ max: 500 }).withMessage('Comment must not exceed 500 characters')
];

// POST /api/feedback - Submit new feedback
app.post('/api/feedback', validateFeedback, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, rating, comment } = req.body;
    
    const feedback = {
      id: Date.now().toString(),
      name,
      email,
      rating,
      comment,
      sentiment: analyzeSentiment(rating, comment),
      priority: determinePriority(rating, analyzeSentiment(rating, comment)),
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    inMemoryStorage.push(feedback);
    
    res.status(201).json({
      message: 'Feedback submitted successfully',
      feedback
    });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({ 
      message: 'Error submitting feedback',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// GET /api/feedback - Get all feedback with pagination
app.get('/api/feedback', (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const sortBy = req.query.sortBy || 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
    const status = req.query.status;
    const rating = req.query.rating ? parseInt(req.query.rating) : null;

    let filteredFeedback = [...inMemoryStorage];

    // Apply filters
    if (status) {
      filteredFeedback = filteredFeedback.filter(f => f.status === status);
    }
    if (rating) {
      filteredFeedback = filteredFeedback.filter(f => f.rating === rating);
    }

    // Apply sorting
    filteredFeedback.sort((a, b) => {
      if (sortBy === 'createdAt' || sortBy === 'updatedAt') {
        return (new Date(a[sortBy]) - new Date(b[sortBy])) * sortOrder;
      }
      return (a[sortBy] > b[sortBy] ? 1 : -1) * sortOrder;
    });

    // Apply pagination
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    const paginatedFeedback = filteredFeedback.slice(startIndex, endIndex);

    res.json({
      feedback: paginatedFeedback,
      currentPage: page,
      totalPages: Math.ceil(filteredFeedback.length / limit),
      totalItems: filteredFeedback.length
    });
  } catch (error) {
    console.error('Error fetching feedback:', error);
    res.status(500).json({ 
      message: 'Error fetching feedback',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

app.get('/api/feedback/stats', async (req, res) => {
  try {
    const total = inMemoryStorage.length;
    const averageRating = total > 0 
      ? inMemoryStorage.reduce((sum, f) => sum + f.rating, 0) / total 
      : 0;

    const byCategory = inMemoryStorage.reduce((acc, f) => {
      acc[f.category] = (acc[f.category] || 0) + 1;
      return acc;
    }, {});

    const bySentiment = inMemoryStorage.reduce((acc, f) => {
      acc[f.sentiment] = (acc[f.sentiment] || 0) + 1;
      return acc;
    }, {});

    res.json({
      total,
      averageRating: Math.round(averageRating * 10) / 10,
      byCategory,
      bySentiment
    });
  } catch (error) {
    console.error('Error fetching statistics:', error);
    res.status(500).json({ message: 'Error fetching statistics' });
  }
});

// PATCH /api/feedback/:id/status - Update feedback status
app.patch('/api/feedback/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    console.log('Updating status for feedback:', id, 'New status:', status);

    if (!['pending', 'reviewed', 'resolved'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const index = inMemoryStorage.findIndex(f => f.id === id);
    console.log('Found feedback at index:', index);

    if (index === -1) {
      return res.status(404).json({ message: 'Feedback not found' });
    }

    // Update the feedback
    inMemoryStorage[index] = {
      ...inMemoryStorage[index],
      status: status,
      updatedAt: new Date()
    };

    console.log('Updated feedback:', inMemoryStorage[index]);

    res.json({
      message: 'Status updated successfully',
      feedback: inMemoryStorage[index]
    });
  } catch (error) {
    console.error('Error updating feedback status:', error);
    res.status(500).json({ 
      message: 'Error updating feedback status',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

app.patch('/api/feedback/:id/assign', async (req, res) => {
  try {
    const { id } = req.params;
    const { assignedTo, priority, followUpDate } = req.body;

    const index = inMemoryStorage.findIndex(f => f._id === id);
    if (index === -1) {
      return res.status(404).json({ message: 'Feedback not found' });
    }

    const updateData = {};
    if (assignedTo) updateData.assignedTo = assignedTo;
    if (priority) updateData.priority = priority;
    if (followUpDate) updateData.followUpDate = new Date(followUpDate);

    inMemoryStorage[index] = { ...inMemoryStorage[index], ...updateData };
    res.json(inMemoryStorage[index]);
  } catch (error) {
    console.error('Error assigning feedback:', error);
    res.status(500).json({ message: 'Error assigning feedback' });
  }
});

app.get('/api/feedback/export', async (req, res) => {
  try {
    const { startDate, endDate, category, status } = req.query;
    let filteredData = [...inMemoryStorage];

    if (startDate && endDate) {
      filteredData = filteredData.filter(f => 
        f.date >= new Date(startDate) && f.date <= new Date(endDate)
      );
    }
    if (category) filteredData = filteredData.filter(f => f.category === category);
    if (status) filteredData = filteredData.filter(f => f.status === status);

    const csvWriter = csv({
      path: 'feedback_export.csv',
      header: [
        { id: 'name', title: 'Name' },
        { id: 'email', title: 'Email' },
        { id: 'rating', title: 'Rating' },
        { id: 'category', title: 'Category' },
        { id: 'sentiment', title: 'Sentiment' },
        { id: 'status', title: 'Status' },
        { id: 'priority', title: 'Priority' },
        { id: 'date', title: 'Date' },
        { id: 'comment', title: 'Comment' },
        { id: 'response', title: 'Response' }
      ]
    });

    await csvWriter.writeRecords(filteredData);
    res.download('feedback_export.csv');
  } catch (error) {
    console.error('Error exporting feedback:', error);
    res.status(500).json({ message: 'Error exporting feedback' });
  }
});

// DELETE /api/feedback/:id - Delete a feedback
app.delete('/api/feedback/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const index = inMemoryStorage.findIndex(f => f.id === id);
    
    if (index === -1) {
      return res.status(404).json({ message: 'Feedback not found' });
    }

    // Remove the feedback from the array
    inMemoryStorage.splice(index, 1);
    
    res.json({ 
      message: 'Feedback deleted successfully',
      id 
    });
  } catch (error) {
    console.error('Error deleting feedback:', error);
    res.status(500).json({ message: 'Error deleting feedback' });
  }
});

// Start server
const PORT = process.env.PORT || 3001;

// Wrap server startup in try-catch
try {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`CORS enabled for origin: http://localhost:3000`);
  });
} catch (error) {
  console.error('Failed to start server:', error);
  process.exit(1);
} 