const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ejs = require('ejs');

const {
  Task,
  CATEGORIES,
  PRIORITIES,
  STATUSES,
  getLocalDateString,
  normalizeScheduledDate,
} = require('../models/Task');
const { buildDailySummary, buildTaskFilter } = require('../controllers/taskController');
const { getLast7Days } = require('../controllers/analyticsController');

describe('Task Model & Date Normalization', () => {
  it('formats local date as YYYY-MM-DD', () => {
    const sample = new Date(2026, 11, 3, 23, 45, 0); // Dec 3, 2026 23:45 local
    assert.equal(getLocalDateString(sample), '2026-12-03');
  });

  it('normalizes YYYY-MM-DD strings without shifting', () => {
    assert.equal(normalizeScheduledDate('2026-12-03'), '2026-12-03');
  });

  it('validates required title and defaults', () => {
    const validTask = new Task({ title: '  DSA Practice  ' });
    const err = validTask.validateSync();
    assert.equal(err, undefined);
    assert.equal(validTask.title, 'DSA Practice');
    assert.equal(validTask.category, 'Study');
    assert.equal(validTask.priority, 'Medium');
    assert.equal(validTask.status, 'Pending');
  });

  it('rejects missing title and invalid enums', () => {
    const invalidTask = new Task({
      category: 'InvalidCat',
      priority: 'Urgent',
      status: 'Archived',
    });
    const err = invalidTask.validateSync();
    assert.ok(err);
    assert.ok(err.errors.title);
    assert.ok(err.errors.category);
    assert.ok(err.errors.priority);
    assert.ok(err.errors.status);
  });
});

describe('Task Controller Helpers', () => {
  it('calculates daily summary and completion percentage accurately', () => {
    const tasks = [
      { status: 'Completed' },
      { status: 'Completed' },
      { status: 'Pending' },
      { status: 'Missed' },
    ];
    const summary = buildDailySummary(tasks);
    assert.deepEqual(summary, {
      total: 4,
      completed: 2,
      missed: 1,
      pending: 1,
      completionRate: 50,
    });
  });

  it('returns 0% completion rate for empty task list', () => {
    const summary = buildDailySummary([]);
    assert.equal(summary.completionRate, 0);
    assert.equal(summary.total, 0);
  });

  it('builds MongoDB filter from query params', () => {
    const filter = buildTaskFilter({
      date: '2026-12-03',
      status: 'Completed',
      category: 'Work/Freelancing',
    });
    assert.deepEqual(filter, {
      scheduledDate: '2026-12-03',
      status: 'Completed',
      category: 'Work/Freelancing',
    });
  });
});

describe('Analytics Helpers', () => {
  it('returns 7 consecutive local dates ending on reference date', () => {
    const days = getLast7Days('2026-12-03');
    assert.equal(days.length, 7);
    assert.equal(days[0], '2026-11-27');
    assert.equal(days[6], '2026-12-03');
  });
});

describe('EJS Views Compilation', () => {
  it('renders index.ejs cleanly without syntax errors', async () => {
    const html = await ejs.renderFile(path.join(__dirname, '../views/index.ejs'), {
      title: 'Daily Routine Tracker',
      activePage: 'dashboard',
      today: '2026-12-03',
      tasks: [],
      groupedTasks: { Pending: [], Completed: [], Missed: [] },
      summary: { total: 0, completed: 0, missed: 0, pending: 0, completionRate: 0 },
      filters: { date: '2026-12-03', status: 'All', category: 'All' },
      categories: CATEGORIES,
      priorities: PRIORITIES,
      statuses: STATUSES,
      errorMessage: null,
      successMessage: null,
    });
    assert.ok(html.includes('RoutineFlow'));
    assert.ok(html.includes('Add Routine Task'));
  });

  it('renders analytics.ejs cleanly without syntax errors', async () => {
    const html = await ejs.renderFile(path.join(__dirname, '../views/analytics.ejs'), {
      title: 'Progress Analytics',
      activePage: 'analytics',
      today: '2026-12-03',
      refDate: '2026-12-03',
      analytics: {
        daily: { date: '2026-12-03', total: 2, completed: 1, missed: 0, pending: 1, completionRate: 50 },
        weekly: [{ date: '2026-12-03', label: 'Dec 03', completed: 1, missed: 0, pending: 1, total: 2 }],
        monthly: {
          month: '2026-12',
          monthLabel: 'December 2026',
          total: 2,
          completed: 1,
          missed: 0,
          pending: 1,
          completionRate: 50,
          categoryBreakdown: CATEGORIES.map((c) => ({
            category: c,
            completed: 0,
            missed: 0,
            pending: 0,
            total: 0,
            completionRate: 0,
          })),
        },
      },
    });
    assert.ok(html.includes('Progress Analytics'));
    assert.ok(html.includes('weeklyChart'));
    assert.ok(html.includes('monthlyCategoryChart'));
  });
});
