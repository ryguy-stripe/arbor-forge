import { slotsForDate, type SlotId } from "@/lib/calendar";
import type { DbConnection } from "@/lib/db";

// An appointment occupies its technician from the moment it is booked until
// it is cancelled. Payment has nothing to do with it.
const OCCUPYING = `a.status IN ('booked', 'confirmed', 'completed')`;

export type SlotQuery = { date: string; slot: string; excludeAppointmentId?: number };

export async function isTechnicianBusy(db: DbConnection, technicianId: number, { date, slot, excludeAppointmentId }: SlotQuery): Promise<boolean> {
  return Boolean(
    await db
      .prepare(
        `SELECT 1 FROM appointments a
         WHERE a.technician_id = ? AND a.date = ? AND a.slot = ? AND a.id != ? AND ${OCCUPYING}`,
      )
      .get(technicianId, date, slot, excludeAppointmentId ?? -1),
  );
}

/** The lowest-id active technician qualified for the service and free in the slot, or null. */
export async function findFreeTechnician(db: DbConnection, query: SlotQuery & { serviceId: number }): Promise<number | null> {
  const row = await db
    .prepare(
      `SELECT t.id FROM technicians t
       JOIN technician_services ts ON ts.technician_id = t.id
       WHERE ts.service_id = ? AND t.active = 1
         AND NOT EXISTS (
           SELECT 1 FROM appointments a
           WHERE a.technician_id = t.id AND a.date = ? AND a.slot = ? AND a.id != ? AND ${OCCUPYING}
         )
       ORDER BY t.id LIMIT 1`,
    )
    .get<{ id: number }>(query.serviceId, query.date, query.slot, query.excludeAppointmentId ?? -1);
  return row?.id ?? null;
}

export function getAvailability(db: DbConnection, serviceId: number, date: string): Promise<{ slot: SlotId; available: boolean }[]> {
  return Promise.all(slotsForDate(date).map(async (slot) => ({ slot, available: (await findFreeTechnician(db, { serviceId, date, slot })) !== null })));
}
