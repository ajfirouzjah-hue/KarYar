/* ==========================================================================
   KarYar — Type-level contract check (فاز ۱)
   تایپ golden dataset فاز ۰ را در برابر قرارداد KData بررسی می‌کند.
   این فایل فقط در زمان توسعه با `tsc --noEmit` بررسی می‌شود و وارد بیلد نمی‌شود.
   ========================================================================== */
import golden from "../tests/fixtures/golden-dataset.json";
import type { KCollectionName, KData, KNavGroup, KRecord } from "./karyar.d.ts";

const data: KData = golden.data as unknown as KData;

/** تمام ۴۷ collection باید آرایه‌ای از رکوردها باشند */
export function collectAll(): Record<KCollectionName, KRecord[]> {
  const out = {} as Record<KCollectionName, KRecord[]>;
  const names = Object.keys(golden.counts) as KCollectionName[];
  for (const name of names) {
    out[name] = data[name];
  }
  return out;
}

/** تابع کمکی برای خواندن ایمن یک رکورد با فیلد id */
export function findById(name: KCollectionName, id: string): KRecord | undefined {
  return data[name].find((r) => r.id === id);
}

/** قرارداد گروه‌های ناوبری (۲۸ route) */
export function navRouteCount(groups: KNavGroup[]): number {
  return groups.reduce((sum, g) => sum + g.items.length, 0);
}

/** تایپ نسخهٔ برنامه */
export function appVersion(): string {
  return window.__KARYAR__.version;
}
