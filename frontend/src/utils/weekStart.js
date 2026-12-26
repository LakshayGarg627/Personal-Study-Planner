const weekDayNumbers = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

export function getWeekStart(date, weekStartDay = "monday") {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);

  const targetDay = weekDayNumbers[weekStartDay] ?? 1;
  const daysSinceStart = (result.getDay() - targetDay + 7) % 7;

  result.setDate(result.getDate() - daysSinceStart);
  return result;
}