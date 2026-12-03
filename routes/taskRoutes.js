const express = require('express');
const taskController = require('../controllers/taskController');
const analyticsController = require('../controllers/analyticsController');

const router = express.Router();

// Server-rendered Views
router.get('/', taskController.renderDashboard);
router.get('/analytics', analyticsController.renderAnalytics);

// JSON API Endpoints
router.get('/api/tasks', taskController.getTasksJson);
router.get('/api/analytics', analyticsController.getAnalyticsJson);

// CRUD Operations
router.post('/tasks', taskController.createTask);
router.put('/tasks/:id', taskController.updateTask);
router.patch('/tasks/:id/status', taskController.updateTaskStatus);
router.delete('/tasks/:id', taskController.deleteTask);

module.exports = router;
