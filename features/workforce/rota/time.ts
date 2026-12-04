export const localInput = (date: string) => {
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export function inZone(input: string, zone: string) {
  const instant = new Date(input);
  const date = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  })
    .format(instant)
    .replace(" ", "T");
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    timeZoneName: "longOffset",
  }).formatToParts(instant);
  return (
    date +
    (parts.find((p) => p.type === "timeZoneName")?.value.replace("GMT", "") ||
      "+00:00")
  );
}

// Datetime-local inputs represent the facility wall clock, independent of the device.
export function facilityInput(instant: string, zone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date(instant))
    .replace(" ", "T");
}
export function fromFacilityInput(
  input: string,
  zone: string,
  original?: string,
) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input))
    throw new Error("Enter a complete duty date and time.");
  const wall = Date.parse(input + ":00Z");
  if (
    !Number.isFinite(wall) ||
    new Date(wall).toISOString().slice(0, 16) !== input
  )
    throw new Error("Enter a valid duty date and time.");
  // Sample offsets on both sides of a clock change, then verify each candidate.
  const offsets = new Set<number>();
  for (let hour = -36; hour <= 36; hour += 6) {
    const instant = wall + hour * 3600000;
    offsets.add(
      Date.parse(
        facilityInput(new Date(instant).toISOString(), zone) + ":00Z",
      ) - instant,
    );
  }
  const candidates = Array.from(offsets)
    .map((offset) => wall - offset)
    .filter(
      (instant) =>
        facilityInput(new Date(instant).toISOString(), zone) === input,
    );
  if (original && facilityInput(original, zone) === input) {
    const minute = Math.floor(Date.parse(original) / 60000) * 60000;
    if (candidates.includes(minute)) return inZone(original, zone);
  }
  if (!candidates.length)
    throw new Error(
      "This time does not exist in the facility timezone because the clocks change. Choose another time.",
    );
  if (candidates.length > 1)
    throw new Error(
      "This time occurs twice in the facility timezone because the clocks change. Choose a time outside the repeated hour.",
    );
  return inZone(new Date(candidates[0]).toISOString(), zone);
}
