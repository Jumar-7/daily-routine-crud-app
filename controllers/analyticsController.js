const {
  Task,
  CATEGORIES,
  getLocalDateString,
  normalizeScheduledDate,
} = require('../models/Task');

/**
 * Returns an array of the last 7 YYYY-MM-DD local date strings ending at refDateStr.
 * @param {string} refDateStr
 * @returns {string[]}
 */
function getLast7Days(refDateStr) {
  const [year, month, day] = refDateStr.split('-').map(Number);
  const dates = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(year, month - 1, day - offset);
    dates.push(getLocalDateString(d));
  }
  return dates;
}

/**
 * Formats a YYYY-MM-DD string into a short readable label (e.g., "Dec 03").
 * @param {string} dateStr
 * @returns {string}
 */
function formatShortDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
}

/**
 * Computes Daily, Weekly, and Monthly analytics using MongoDB aggregation pipelines.
 * @param {string} [referenceDate]
 */
async function computeAnalyticsData(referenceDate) {
  const todayStr = normalizeScheduledDate(referenceDate || getLocalDateString());
  const weekDates = getLast7Days(todayStr);
  const weekStartStr = weekDates[0];
  const monthPrefix = todayStr.slice(0, 7); // YYYY-MM

  const [year, month] = monthPrefix.split('-').map(Number);
  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  // 1. Daily Aggregation
  const dailyAgg = await Task.aggregate([
    { $match: { scheduledDate: todayStr } },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
      },
    },
  ]);

  const dailyCounts = { Pending: 0, Completed: 0, Missed: 0 };
  for (const item of dailyAgg) {
    if (dailyCounts[item._id] !== undefined) {
      dailyCounts[item._id] = item.count;
    }
  }
  const dailyTotal = dailyCounts.Pending + dailyCounts.Completed + dailyCounts.Missed;
  const dailyReport = {
    date: todayStr,
    total: dailyTotal,
    completed: dailyCounts.Completed,
    missed: dailyCounts.Missed,
    pending: dailyCounts.Pending,
    completionRate: dailyTotal > 0 ? Math.round((dailyCounts.Completed / dailyTotal) * 100) : 0,
  };

  // 2. Weekly Aggregation (Last 7 Days)
  const weeklyAgg = await Task.aggregate([
    { $match: { scheduledDate: { $gte: weekStartStr, $lte: todayStr } } },
    {
      $group: {
        _id: { date: '$scheduledDate', status: '$status' },
        count: { $sum: 1 },
      },
    },
  ]);

  const weeklyMap = new Map();
  for (const dateStr of weekDates) {
    weeklyMap.set(dateStr, {
      date: dateStr,
      label: formatShortDate(dateStr),
      completed: 0,
      missed: 0,
      pending: 0,
      total: 0,
    });
  }

  for (const row of weeklyAgg) {
    const entry = weeklyMap.get(row._id.date);
    if (!entry) continue;
    if (row._id.status === 'Completed') entry.completed = row.count;
    else if (row._id.status === 'Missed') entry.missed = row.count;
    else if (row._id.status === 'Pending') entry.pending = row.count;
    entry.total = entry.completed + entry.missed + entry.pending;
  }
  const weeklyReport = Array.from(weeklyMap.values());

  // 3. Monthly Aggregation (Totals + Category Breakdown)
  const monthlyCategoryAgg = await Task.aggregate([
    { $match: { scheduledDate: { $regex: `^${monthPrefix}-` } } },
    {
      $group: {
        _id: { category: '$category', status: '$status' },
        count: { $sum: 1 },
      },
    },
  ]);

  const categoryMap = new Map();
  for (const cat of CATEGORIES) {
    categoryMap.set(cat, {
      category: cat,
      completed: 0,
      missed: 0,
      pending: 0,
      total: 0,
      completionRate: 0,
    });
  }

  for (const row of monthlyCategoryAgg) {
    const catEntry = categoryMap.get(row._id.category);
    if (!catEntry) continue;
    if (row._id.status === 'Completed') catEntry.completed = row.count;
    else if (row._id.status === 'Missed') catEntry.missed = row.count;
    else if (row._id.status === 'Pending') catEntry.pending = row.count;
  }

  let monthTotal = 0;
  let monthCompleted = 0;
  let monthMissed = 0;
  let monthPending = 0;

  const categoryBreakdown = Array.from(categoryMap.values()).map((entry) => {
    entry.total = entry.completed + entry.missed + entry.pending;
    entry.completionRate = entry.total > 0 ? Math.round((entry.completed / entry.total) * 100) : 0;
    monthTotal += entry.total;
    monthCompleted += entry.completed;
    monthMissed += entry.missed;
    monthPending += entry.pending;
    return entry;
  });

  const monthlyReport = {
    month: monthPrefix,
    monthLabel,
    total: monthTotal,
    completed: monthCompleted,
    missed: monthMissed,
    pending: monthPending,
    completionRate: monthTotal > 0 ? Math.round((monthCompleted / monthTotal) * 100) : 0,
    categoryBreakdown,
  };

  return {
    daily: dailyReport,
    weekly: weeklyReport,
    monthly: monthlyReport,
  };
}

/**
 * GET /analytics
 * Renders the dedicated Daily / Weekly / Monthly Progress Analytics page.
 */
async function renderAnalytics(req, res, next) {
  try {
    const today = getLocalDateString();
    const refDate = req.query.date ? normalizeScheduledDate(req.query.date) : today;
    const analytics = await computeAnalyticsData(refDate);

    res.render('analytics', {
      title: 'Progress Analytics | Daily Routine Tracker',
      activePage: 'analytics',
      today,
      refDate,
      analytics,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/analytics
 * Returns Daily, Weekly, and Monthly analytics in JSON format.
 */
async function getAnalyticsJson(req, res, next) {
  try {
    const refDate = req.query.date ? normalizeScheduledDate(req.query.date) : getLocalDateString();
    const analytics = await computeAnalyticsData(refDate);

    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  renderAnalytics,
  getAnalyticsJson,
  computeAnalyticsData,
  getLast7Days,
};
