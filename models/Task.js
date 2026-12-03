const mongoose = require('mongoose');

const CATEGORIES = ['Study', 'Work/Freelancing', 'Personal', 'Health'];
const PRIORITIES = ['High', 'Medium', 'Low'];
const STATUSES = ['Pending', 'Completed', 'Missed'];

/**
 * Returns today's date formatted as YYYY-MM-DD in the local timezone.
 * Avoids UTC off-by-one shifts caused by toISOString().
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Normalizes a Date object or date string into a YYYY-MM-DD local date string.
 * @param {string|Date} input
 * @returns {string}
 */
function normalizeScheduledDate(input) {
  if (!input) {
    return getLocalDateString();
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return getLocalDateString(parsed);
    }
    return trimmed;
  }
  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    return getLocalDateString(input);
  }
  return getLocalDateString();
}

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    category: {
      type: String,
      enum: {
        values: CATEGORIES,
        message: 'Category must be one of: Study, Work/Freelancing, Personal, Health',
      },
      default: 'Study',
    },
    priority: {
      type: String,
      enum: {
        values: PRIORITIES,
        message: 'Priority must be one of: High, Medium, Low',
      },
      default: 'Medium',
    },
    scheduledDate: {
      type: String,
      required: [true, 'Scheduled date is required'],
      default: () => getLocalDateString(),
      set: normalizeScheduledDate,
      validate: {
        validator: (val) => /^\d{4}-\d{2}-\d{2}$/.test(val),
        message: 'Scheduled date must be in YYYY-MM-DD format',
      },
    },
    timeSlot: {
      type: String,
      trim: true,
      default: 'Anytime',
      maxlength: [60, 'Time slot cannot exceed 60 characters'],
    },
    status: {
      type: String,
      enum: {
        values: STATUSES,
        message: 'Status must be one of: Pending, Completed, Missed',
      },
      default: 'Pending',
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for fast dashboard filtering and analytics aggregation
taskSchema.index({ scheduledDate: 1, status: 1 });
taskSchema.index({ scheduledDate: 1, category: 1 });

const Task = mongoose.models.Task || mongoose.model('Task', taskSchema);

module.exports = {
  Task,
  CATEGORIES,
  PRIORITIES,
  STATUSES,
  getLocalDateString,
  normalizeScheduledDate,
};
