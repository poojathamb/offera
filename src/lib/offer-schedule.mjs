// Weekly windows use Indian Standard Time. End is exclusive; overnight windows are unsupported.
export function indiaClock(date = new Date()) {
  const shifted = new Date(new Date(date).getTime() + 330 * 60000);
  return { day: shifted.getUTCDay(), minute: shifted.getUTCHours() * 60 + shifted.getUTCMinutes() };
}
export function parseSchedule(body) {
  const days = body.weekdays ?? [];
  if (!Array.isArray(days) || days.some(d => !Number.isInteger(d) || d < 0 || d > 6)) return null;
  const start = body.dailyStartMinute ?? null, end = body.dailyEndMinute ?? null;
  if (!(start === null && end === null) &&
      !(Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end <= 1440 && start < end)) return null;
  return { weekdays: days.length ? [...new Set(days)] : null, dailyStartMinute: start, dailyEndMinute: end };
}
export function inSchedule(offer, date = new Date()) {
  const { day, minute } = indiaClock(date);
  return (!offer.weekdays?.length || offer.weekdays.includes(day)) &&
    (offer.dailyStartMinute == null || (minute >= offer.dailyStartMinute && minute < offer.dailyEndMinute));
}

export function nextScheduledAt(offer, from = new Date()) {
  const start = Math.max(new Date(from).getTime(), new Date(offer.startsAt).getTime());
  const end = new Date(offer.expiresAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return null;
  const offset = 330 * 60000;
  const midnight = Math.floor((start + offset) / 86400000) * 86400000 - offset;
  for (let i = 0; i <= 7; i++) {
    const dayStart = midnight + i * 86400000;
    const candidate = Math.max(start, dayStart + (offer.dailyStartMinute ?? 0) * 60000);
    const close = dayStart + (offer.dailyEndMinute ?? 1440) * 60000;
    if (candidate < close && candidate <= end && inSchedule(offer, new Date(candidate))) return new Date(candidate);
  }
  return null;
}
