const mongoose = require('mongoose');
const {
  Task,
  CATEGORIES,
  PRIORITIES,
  STATUSES,
  getLocalDateString,
  normalizeScheduledDate,
} = require('../models/Task');

/**
 * Computes daily summary counts and completion percentage for a list of tasks.
 * @param {Array} tasks
 * @returns {{ total: number, completed: number, missed: number, pending: number, completionRate: number }}
 */
function buildDailySummary(tasks) {
  const total = tasks.length;
  let completed = 0;
  let missed = 0;
  let pending = 0;

  for (const task of tasks) {
    if (task.status === 'Completed') completed += 1;
    else if (task.status === 'Missed') missed += 1;
    else pending += 1;
  }

  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, missed, pending, completionRate };
}

/**
 * Builds a MongoDB query filter from request query parameters.
 * @param {Object} query
 * @param {boolean} [defaultToToday=false]
 */
function buildTaskFilter(query, defaultToToday = false) {
  const filter = {};
  const dateParam = query.date;

  if (dateParam && dateParam !== 'all') {
    filter.scheduledDate = normalizeScheduledDate(dateParam);
  } else if (defaultToToday && dateParam !== 'all') {
    filter.scheduledDate = getLocalDateString();
  }

  if (query.status && STATUSES.includes(query.status)) {
    filter.status = query.status;
  }

  if (query.category && CATEGORIES.includes(query.category)) {
    filter.category = query.category;
  }

  return filter;
}

/**
 * Helper to determine if client expects JSON rather than HTML redirect.
 */
function wantsJson(req) {
  return (
    req.xhr ||
    (req.headers.accept && req.headers.accept.includes('application/json')) ||
    req.originalUrl.startsWith('/api/')
  );
}

/**
 * GET /
 * Renders the main Daily Routine & Task Dashboard.
 */
async function renderDashboard(req, res, next) {
  try {
    const today = getLocalDateString();
    const selectedDate = req.query.date === 'all' ? 'all' : normalizeScheduledDate(req.query.date || today);
    const selectedStatus = STATUSES.includes(req.query.status) ? req.query.status : 'All';
    const selectedCategory = CATEGORIES.includes(req.query.category) ? req.query.category : 'All';

    const filter = buildTaskFilter(
      {
        date: selectedDate,
        status: selectedStatus !== 'All' ? selectedStatus : undefined,
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
      },
      true
    );

    const tasks = await Task.find(filter).sort({ scheduledDate: -1, priority: 1, createdAt: 1 }).lean();

    // Summary is always calculated for the selected date (or all matched tasks if date === 'all')
    const summaryFilter = selectedDate === 'all' ? {} : { scheduledDate: selectedDate };
    const dateTasks =
      selectedStatus === 'All' && selectedCategory === 'All'
        ? tasks
        : await Task.find(summaryFilter).lean();
    const summary = buildDailySummary(dateTasks);

    const groupedTasks = {
      Pending: tasks.filter((t) => t.status === 'Pending'),
      Completed: tasks.filter((t) => t.status === 'Completed'),
      Missed: tasks.filter((t) => t.status === 'Missed'),
    };

    res.render('index', {
      title: 'Daily Routine Tracker',
      activePage: 'dashboard',
      today,
      tasks,
      groupedTasks,
      summary,
      filters: {
        date: selectedDate,
        status: selectedStatus,
        category: selectedCategory,
      },
      categories: CATEGORIES,
      priorities: PRIORITIES,
      statuses: STATUSES,
      errorMessage: req.query.error || null,
      successMessage: req.query.success || null,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/tasks
 * Returns JSON list of tasks with optional date, status, and category filters.
 */
async function getTasksJson(req, res, next) {
  try {
    const filter = buildTaskFilter(req.query, false);
    const tasks = await Task.find(filter).sort({ scheduledDate: -1, createdAt: 1 }).lean();
    const summary = buildDailySummary(tasks);

    res.status(200).json({
      success: true,
      count: tasks.length,
      summary,
      data: tasks,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /tasks
 * Creates a new routine task.
 */
async function createTask(req, res, next) {
  try {
    const { title, description, category, priority, scheduledDate, timeSlot, status } = req.body;

    const newTask = await Task.create({
      title,
      description,
      category: category || 'Study',
      priority: priority || 'Medium',
      scheduledDate: scheduledDate || getLocalDateString(),
      timeSlot: timeSlot && timeSlot.trim() ? timeSlot.trim() : 'Anytime',
      status: status || 'Pending',
    });

    if (wantsJson(req)) {
      const dateTasks = await Task.find({ scheduledDate: newTask.scheduledDate }).lean();
      return res.status(201).json({
        success: true,
        message: 'Task created successfully',
        data: newTask,
        summary: buildDailySummary(dateTasks),
      });
    }

    return res.redirect(`/?date=${encodeURIComponent(newTask.scheduledDate)}&success=${encodeURIComponent('Task added to your routine.')}`);
  } catch (err) {
    if (err.name === 'ValidationError') {
      const message = Object.values(err.errors)
        .map((e) => e.message)
        .join(', ');
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message });
      }
      return res.redirect(`/?error=${encodeURIComponent(message)}`);
    }
    next(err);
  }
}

/**
 * PUT /tasks/:id
 * Updates an existing task's details.
 */
async function updateTask(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format' });
    }

    const { title, description, category, priority, scheduledDate, timeSlot, status } = req.body;
    const updates = {};

    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (category !== undefined) updates.category = category;
    if (priority !== undefined) updates.priority = priority;
    if (scheduledDate !== undefined) updates.scheduledDate = normalizeScheduledDate(scheduledDate);
    if (timeSlot !== undefined) updates.timeSlot = timeSlot.trim() || 'Anytime';
    if (status !== undefined) updates.status = status;

    const updatedTask = await Task.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!updatedTask) {
      if (wantsJson(req)) {
        return res.status(404).json({ success: false, message: 'Task not found' });
      }
      return res.redirect('/?error=Task+not+found');
    }

    if (wantsJson(req)) {
      const dateTasks = await Task.find({ scheduledDate: updatedTask.scheduledDate }).lean();
      return res.status(200).json({
        success: true,
        message: 'Task updated successfully',
        data: updatedTask,
        summary: buildDailySummary(dateTasks),
      });
    }

    return res.redirect(`/?date=${encodeURIComponent(updatedTask.scheduledDate)}&success=${encodeURIComponent('Task updated successfully.')}`);
  } catch (err) {
    if (err.name === 'ValidationError') {
      const message = Object.values(err.errors)
        .map((e) => e.message)
        .join(', ');
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message });
      }
      return res.redirect(`/?error=${encodeURIComponent(message)}`);
    }
    next(err);
  }
}

/**
 * PATCH /tasks/:id/status
 * Quick one-click status toggle (Pending | Completed | Missed).
 */
async function updateTaskStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format' });
    }

    if (!STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${STATUSES.join(', ')}`,
      });
    }

    const updatedTask = await Task.findByIdAndUpdate(
      id,
      { status },
      { new: true, runValidators: true }
    );

    if (!updatedTask) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const dateTasks = await Task.find({ scheduledDate: updatedTask.scheduledDate }).lean();
    const summary = buildDailySummary(dateTasks);

    return res.status(200).json({
      success: true,
      message: `Task marked as ${status}`,
      data: updatedTask,
      summary,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /tasks/:id
 * Permanently deletes a task from MongoDB.
 */
async function deleteTask(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format' });
    }

    const deletedTask = await Task.findByIdAndDelete(id);
    if (!deletedTask) {
      if (wantsJson(req)) {
        return res.status(404).json({ success: false, message: 'Task not found' });
      }
      return res.redirect('/?error=Task+not+found');
    }

    if (wantsJson(req)) {
      const dateTasks = await Task.find({ scheduledDate: deletedTask.scheduledDate }).lean();
      return res.status(200).json({
        success: true,
        message: 'Task deleted permanently',
        data: { _id: deletedTask._id },
        summary: buildDailySummary(dateTasks),
      });
    }

    return res.redirect(`/?date=${encodeURIComponent(deletedTask.scheduledDate)}&success=${encodeURIComponent('Task deleted.')}`);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  renderDashboard,
  getTasksJson,
  createTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
  buildDailySummary,
  buildTaskFilter,
};
