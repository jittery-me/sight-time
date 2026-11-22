import { z } from 'zod';
export const domainSchema = z
  .string()
  .max(253)
  .regex(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/);
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const date = new Date(s);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === s;
  }, 'Invalid calendar date');
export const today = () => new Date().toISOString().slice(0, 10);
export const queryDate = (value: string | undefined) => dateSchema.parse(value ?? today());
export async function getOverrides(db: D1Database, deviceId: string, date: string) {
  return (
    await db
      .prepare(
        'SELECT id,domain,date,extra_minutes AS extraMinutes FROM overrides WHERE device_id=? AND date=?',
      )
      .bind(deviceId, date)
      .all()
  ).results;
}
