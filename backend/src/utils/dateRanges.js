function startOfDay(d) {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function endOfDay(d) {
  const copy = new Date(d);
  copy.setHours(23, 59, 59, 999);
  return copy;
}

function resolveDateRange(preset, startDateStr, endDateStr, now = new Date()) {
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  switch (preset) {
    case 'today':
      return { start: todayStart, end: todayEnd };
    case 'yesterday': {
      const y = new Date(todayStart);
      y.setDate(y.getDate() - 1);
      return { start: startOfDay(y), end: endOfDay(y) };
    }
    case 'last7': {
      const s = new Date(todayStart);
      s.setDate(s.getDate() - 6);
      return { start: s, end: todayEnd };
    }
    case 'last30': {
      const s = new Date(todayStart);
      s.setDate(s.getDate() - 29);
      return { start: s, end: todayEnd };
    }
    case 'thisMonth': {
      const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      const e = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      return { start: s, end: e };
    }
    case 'prevMonth': {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      const e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { start: s, end: e };
    }
    case 'custom': {
      const start = startDateStr ? startOfDay(new Date(startDateStr)) : null;
      const end = endDateStr ? endOfDay(new Date(endDateStr)) : null;
      return { start, end };
    }
    case 'all':
    default:
      if (startDateStr || endDateStr) {
        return {
          start: startDateStr ? startOfDay(new Date(startDateStr)) : null,
          end: endDateStr ? endOfDay(new Date(endDateStr)) : null
        };
      }
      return { start: null, end: null };
  }
}

module.exports = { startOfDay, endOfDay, resolveDateRange };
