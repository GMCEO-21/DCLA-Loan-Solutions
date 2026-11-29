const manilaDateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  month: "numeric",
  day: "numeric",
});

/**
 * True from December 1 through January 6 (Asia/Manila time).
 * `VITE_FORCE_CHRISTMAS=on|off` overrides the date check.
 */
export function isChristmasSeason(date: Date = new Date()): boolean {
  const override = import.meta.env.VITE_FORCE_CHRISTMAS;
  if (override === "on") return true;
  if (override === "off") return false;

  const parts = manilaDateFormat.formatToParts(date);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);

  return month === 12 || (month === 1 && day <= 6);
}
