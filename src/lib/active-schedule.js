import { offers } from "@/db/schema";
import { and, or, eq, inArray, lte, gt } from "@/db/query";
import { indiaClock } from "./offer-schedule.mjs";
export function activeSchedule(date = new Date()) {
  const { day, minute } = indiaClock(date);
  return and(
    or(eq(offers.weekdays, null), inArray(offers.weekdays, [day])),
    or(eq(offers.dailyStartMinute, null), and(lte(offers.dailyStartMinute, minute), gt(offers.dailyEndMinute, minute)))
  );
}
