import { expect, test } from "vitest";
import { createService, listServices, setServiceActive, updateService } from "@/lib/services";
import { createTechnician, getTechnician, listTechnicians, updateTechnician } from "@/lib/technicians";
import { seededDb, SERVICE } from "./helpers";

test("listServices can return only active services", async () => {
  const { db } = await seededDb();
  setServiceActive(db, SERVICE.storm, false);
  expect(listServices(db, { activeOnly: true }).map((s) => s.name)).not.toContain("Storm Cleanup");
  expect(listServices(db, { activeOnly: false })).toHaveLength(6);
});

test("createService validates its input", async () => {
  const { db } = await seededDb();
  const base = { name: "Cabling & Bracing", description: "", priceCents: 27500, durationMinutes: 120 };
  expect(createService(db, base).priceCents).toBe(27500);
  expect(() => createService(db, { ...base, priceCents: 10.5 })).toThrow();
  expect(() => createService(db, { ...base, priceCents: 49 })).toThrow();
  expect(() => createService(db, { ...base, name: "  " })).toThrow();
  expect(() => createService(db, { ...base, durationMinutes: 180 })).toThrow();
});

test("updateService changes the stored fields", async () => {
  const { db } = await seededDb();
  const updated = updateService(db, SERVICE.hedge, { name: "Hedge Care", description: "d", priceCents: 20000, durationMinutes: 90 });
  expect(updated).toMatchObject({ name: "Hedge Care", priceCents: 20000, durationMinutes: 90, active: true });
});

test("updateTechnician replaces qualifications", async () => {
  const { db } = await seededDb();
  const before = getTechnician(db, 1)!;
  updateTechnician(db, 1, { name: before.name, email: before.email, phone: before.phone, serviceIds: [SERVICE.stump] });
  expect(getTechnician(db, 1)!.serviceIds).toEqual([SERVICE.stump]);
});

test("createTechnician stores qualifications", async () => {
  const { db } = await seededDb();
  const tech = createTechnician(db, { name: "New Tech", email: "", phone: "", serviceIds: [SERVICE.trimming, SERVICE.hedge] });
  expect(tech.serviceIds).toEqual([SERVICE.trimming, SERVICE.hedge]);
  expect(listTechnicians(db)).toHaveLength(5);
  expect(() => createTechnician(db, { name: " ", email: "", phone: "", serviceIds: [] })).toThrow();
});
