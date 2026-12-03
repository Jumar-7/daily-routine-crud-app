/**
 * Frontend controller for Daily Routine & Task Progress Tracker
 * Handles AJAX status toggles, Edit modal, Delete confirmation, and Chart.js rendering.
 */

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  const colorClasses =
    type === 'error'
      ? 'bg-rose-600 text-white'
      : 'bg-slate-900 text-white';

  toast.className = `${colorClasses} px-4 py-2.5 rounded-xl shadow-lg text-xs font-medium transition-opacity duration-300 pointer-events-auto`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('opacity-0');
    setTimeout(() => toast.remove(), 300);
  }, 2600);
}

function updateSummaryBanner(summary) {
  if (!summary) return;
  const totalEl = document.getElementById('summary-total');
  const pendingEl = document.getElementById('summary-pending');
  const completedEl = document.getElementById('summary-completed');
  const missedEl = document.getElementById('summary-missed');
  const rateEl = document.getElementById('summary-rate');
  const barEl = document.getElementById('summary-progress-bar');

  if (totalEl) totalEl.textContent = summary.total;
  if (pendingEl) pendingEl.textContent = summary.pending;
  if (completedEl) completedEl.textContent = summary.completed;
  if (missedEl) missedEl.textContent = summary.missed;
  if (rateEl) rateEl.textContent = `${summary.completionRate}%`;
  if (barEl) barEl.style.width = `${summary.completionRate}%`;
}

function refreshGroupCounts() {
  document.querySelectorAll('[data-status-group]').forEach((group) => {
    const status = group.getAttribute('data-status-group');
    const list = group.querySelector('.task-list');
    const cards = list ? list.querySelectorAll('.task-card') : [];
    const countBadge = group.querySelector('.group-count');

    if (countBadge) {
      countBadge.textContent = cards.length;
    }

    const existingPlaceholder = list ? list.querySelector('.empty-placeholder') : null;
    if (cards.length === 0 && list && !existingPlaceholder) {
      const p = document.createElement('p');
      p.className =
        'empty-placeholder text-xs text-slate-400 italic py-3 text-center border border-dashed border-slate-200 rounded-xl';
      p.textContent = `No ${status.toLowerCase()} tasks for this view.`;
      list.appendChild(p);
    } else if (cards.length > 0 && existingPlaceholder) {
      existingPlaceholder.remove();
    }
  });
}

function rebuildActionButtons(card, taskId, newStatus) {
  const btnContainer = card.querySelector('.flex.flex-wrap.items-center.gap-1\\.5');
  if (!btnContainer) return;

  const buttons = [];
  if (newStatus !== 'Completed') {
    buttons.push(`
      <button type="button" onclick="toggleTaskStatus('${taskId}', 'Completed')"
        class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
        title="Mark as Completed">Complete</button>
    `);
  }
  if (newStatus !== 'Missed') {
    buttons.push(`
      <button type="button" onclick="toggleTaskStatus('${taskId}', 'Missed')"
        class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-100 hover:bg-rose-200 text-rose-800 transition-colors cursor-pointer"
        title="Mark as Missed">Missed</button>
    `);
  }
  if (newStatus !== 'Pending') {
    buttons.push(`
      <button type="button" onclick="toggleTaskStatus('${taskId}', 'Pending')"
        class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-amber-100 hover:bg-amber-200 text-amber-800 transition-colors cursor-pointer"
        title="Reset to Pending">Reset</button>
    `);
  }

  buttons.push(`
    <button type="button" onclick="openEditModal('${taskId}')"
      class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer">Edit</button>
  `);
  buttons.push(`
    <button type="button" onclick="deleteTask('${taskId}')"
      class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 transition-colors cursor-pointer">Delete</button>
  `);

  btnContainer.innerHTML = buttons.join('');
}

async function toggleTaskStatus(taskId, newStatus) {
  try {
    const res = await fetch(`/tasks/${encodeURIComponent(taskId)}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ status: newStatus }),
    });

    const payload = await res.json();
    if (!res.ok || !payload.success) {
      throw new Error(payload.message || 'Failed to update task status');
    }

    const card = document.querySelector(`.task-card[data-task-id="${taskId}"]`);
    if (card) {
      card.setAttribute('data-task-status', newStatus);
      const titleEl = card.querySelector('h4');
      if (titleEl) {
        if (newStatus === 'Completed') {
          titleEl.classList.add('line-through', 'text-slate-500');
        } else {
          titleEl.classList.remove('line-through', 'text-slate-500');
        }
      }

      rebuildActionButtons(card, taskId, newStatus);

      const targetList = document.querySelector(`.task-list[data-list-status="${newStatus}"]`);
      if (targetList) {
        targetList.appendChild(card);
      } else {
        // Filtered to a single status that no longer matches
        card.remove();
      }
      refreshGroupCounts();
    }

    updateSummaryBanner(payload.summary);
    showToast(`Task marked as ${newStatus}`);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openEditModal(taskId) {
  const card = document.querySelector(`.task-card[data-task-id="${taskId}"]`);
  const modal = document.getElementById('edit-modal');
  if (!card || !modal) return;

  document.getElementById('edit-task-id').value = taskId;
  document.getElementById('edit-title').value = card.getAttribute('data-task-title') || '';
  document.getElementById('edit-description').value = card.getAttribute('data-task-description') || '';
  document.getElementById('edit-category').value = card.getAttribute('data-task-category') || 'Study';
  document.getElementById('edit-priority').value = card.getAttribute('data-task-priority') || 'Medium';
  document.getElementById('edit-date').value = card.getAttribute('data-task-date') || '';
  document.getElementById('edit-timeslot').value = card.getAttribute('data-task-timeslot') || '';

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeEditModal() {
  const modal = document.getElementById('edit-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

async function deleteTask(taskId) {
  const confirmed = window.confirm('Are you sure you want to permanently delete this task?');
  if (!confirmed) return;

  try {
    const res = await fetch(`/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
      headers: {
        Accept: 'application/json',
      },
    });

    const payload = await res.json();
    if (!res.ok || !payload.success) {
      throw new Error(payload.message || 'Failed to delete task');
    }

    const card = document.querySelector(`.task-card[data-task-id="${taskId}"]`);
    if (card) {
      card.remove();
      refreshGroupCounts();
    }

    updateSummaryBanner(payload.summary);
    showToast('Task deleted permanently');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Edit form submission
document.addEventListener('DOMContentLoaded', () => {
  const editForm = document.getElementById('edit-task-form');
  if (editForm) {
    editForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const taskId = document.getElementById('edit-task-id').value;
      const body = {
        title: document.getElementById('edit-title').value,
        description: document.getElementById('edit-description').value,
        category: document.getElementById('edit-category').value,
        priority: document.getElementById('edit-priority').value,
        scheduledDate: document.getElementById('edit-date').value,
        timeSlot: document.getElementById('edit-timeslot').value,
      };

      try {
        const res = await fetch(`/tasks/${encodeURIComponent(taskId)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(body),
        });
        const payload = await res.json();
        if (!res.ok || !payload.success) {
          throw new Error(payload.message || 'Failed to update task');
        }
        closeEditModal();
        window.location.reload();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // Initialize Time Slot Template Picker
  initTimeSlotPicker();

  // Initialize Analytics Charts if on /analytics
  const analyticsEl = document.getElementById('analytics-data');
  if (analyticsEl && typeof Chart !== 'undefined') {
    const analytics = JSON.parse(analyticsEl.textContent);
    initAnalyticsCharts(analytics);
  }
});

function format24To12(time24) {
  if (!time24 || !time24.includes(':')) return '';
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr, 10);
  const period = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${mStr} ${period}`;
}

function initTimeSlotPicker() {
  const popover = document.getElementById('timeslot-popover');
  if (!popover) return;

  const closeBtn = document.getElementById('timeslot-close');
  const applyCustomBtn = document.getElementById('timeslot-apply-custom');
  const startInput = document.getElementById('timeslot-start');
  const endInput = document.getElementById('timeslot-end');
  let activeInput = null;

  function openPopoverFor(inputEl) {
    activeInput = inputEl;
    const rect = inputEl.getBoundingClientRect();
    popover.classList.remove('hidden');

    const popoverWidth = popover.offsetWidth || 288;
    const left = Math.min(rect.left, window.innerWidth - popoverWidth - 12);
    const spaceBelow = window.innerHeight - rect.bottom;
    const popoverHeight = popover.offsetHeight || 320;
    const top =
      spaceBelow >= popoverHeight + 8
        ? rect.bottom + 6
        : Math.max(12, rect.top - popoverHeight - 6);

    popover.style.left = `${Math.max(12, left)}px`;
    popover.style.top = `${top}px`;
  }

  function closePopover() {
    popover.classList.add('hidden');
    activeInput = null;
  }

  document.querySelectorAll('[data-timeslot-trigger]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetId = btn.getAttribute('data-timeslot-trigger');
      const targetInput = document.getElementById(targetId);
      if (!targetInput) return;

      if (activeInput === targetInput && !popover.classList.contains('hidden')) {
        closePopover();
      } else {
        openPopoverFor(targetInput);
      }
    });
  });

  document.querySelectorAll('[data-timeslot-input]').forEach((input) => {
    input.addEventListener('click', (e) => {
      e.stopPropagation();
      if (activeInput === input && !popover.classList.contains('hidden')) {
        closePopover();
      } else {
        openPopoverFor(input);
      }
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPopoverFor(input);
      }
    });
  });

  popover.querySelectorAll('[data-preset-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (activeInput) {
        activeInput.value = btn.getAttribute('data-preset-slot');
      }
      closePopover();
    });
  });

  if (applyCustomBtn) {
    applyCustomBtn.addEventListener('click', () => {
      if (activeInput && startInput && endInput && startInput.value && endInput.value) {
        activeInput.value = `${format24To12(startInput.value)} - ${format24To12(endInput.value)}`;
      }
      closePopover();
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', closePopover);
  }

  document.addEventListener('click', (e) => {
    if (popover.classList.contains('hidden')) return;
    if (
      !popover.contains(e.target) &&
      !e.target.closest('[data-timeslot-trigger]') &&
      !e.target.hasAttribute('data-timeslot-input')
    ) {
      closePopover();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !popover.classList.contains('hidden')) {
      closePopover();
    }
  });
}

function initAnalyticsCharts(analytics) {
  const weeklyCtx = document.getElementById('weeklyChart');
  if (weeklyCtx) {
    const labels = analytics.weekly.map((d) => d.label);
    new Chart(weeklyCtx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Completed',
            data: analytics.weekly.map((d) => d.completed),
            backgroundColor: '#10b981',
            borderRadius: 6,
          },
          {
            label: 'Pending',
            data: analytics.weekly.map((d) => d.pending),
            backgroundColor: '#f59e0b',
            borderRadius: 6,
          },
          {
            label: 'Missed',
            data: analytics.weekly.map((d) => d.missed),
            backgroundColor: '#ef4444',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1 } },
        },
        plugins: {
          legend: { position: 'bottom' },
        },
      },
    });
  }

  const monthlyCtx = document.getElementById('monthlyCategoryChart');
  if (monthlyCtx) {
    const categories = analytics.monthly.categoryBreakdown;
    new Chart(monthlyCtx, {
      type: 'doughnut',
      data: {
        labels: categories.map((c) => c.category),
        datasets: [
          {
            label: 'Tasks',
            data: categories.map((c) => c.total),
            backgroundColor: ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b'],
            borderWidth: 2,
            borderColor: '#ffffff',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom' },
        },
      },
    });
  }
}
