import { expect, test } from "vitest";
import { createService, listServices, setServiceActive, updateService } from "@/lib/services";
import { createTechnician, getTechnician, listTechnicians, updateTechnician } from "@/lib/technicians";
import { seededDb, SERVICE } from "./helpers";

test("listServices can return only active services", async () => {
  const { db } = await seededDb();
  await setServiceActive(db, SERVICE.storm, false);
  expect((await listServices(db, { activeOnly: true })).map((s) => s.name)).not.toContain("Storm Cleanup");
  expect(await listServices(db, { activeOnly: false })).toHaveLength(6);
});

test("createService validates its input", async () => {
  const { db } = await seededDb();
  const base = { name: "Cabling & Bracing", description: "", priceCents: 27500, durationMinutes: 120 };
  expect((await createService(db, base)).priceCents).toBe(27500);
  await expect(createService(db, { ...base, priceCents: 10.5 })).rejects.toThrow();
  await expect(createService(db, { ...base, priceCents: 49 })).rejects.toThrow();
  await expect(createService(db, { ...base, name: "  " })).rejects.toThrow();
  await expect(createService(db, { ...base, durationMinutes: 180 })).rejects.toThrow();
});

test("updateService changes the stored fields", async () => {
  const { db } = await seededDb();
  const updated = await updateService(db, SERVICE.hedge, { name: "Hedge Care", description: "d", priceCents: 20000, durationMinutes: 90 });
  expect(updated).toMatchObject({ name: "Hedge Care", priceCents: 20000, durationMinutes: 90, active: true });
});

test("updateTechnician replaces qualifications", async () => {
  const { db } = await seededDb();
  const before = (await getTechnician(db, 1))!;
  await updateTechnician(db, 1, { name: before.name, email: before.email, phone: before.phone, serviceIds: [SERVICE.stump] });
  expect((await getTechnician(db, 1))!.serviceIds).toEqual([SERVICE.stump]);
});

test("createTechnician stores qualifications", async () => {
  const { db } = await seededDb();
  const tech = await createTechnician(db, { name: "New Tech", email: "", phone: "", serviceIds: [SERVICE.trimming, SERVICE.hedge] });
  expect(tech.serviceIds).toEqual([SERVICE.trimming, SERVICE.hedge]);
  expect(await listTechnicians(db)).toHaveLength(5);
  await expect(createTechnician(db, { name: " ", email: "", phone: "", serviceIds: [] })).rejects.toThrow();
});
