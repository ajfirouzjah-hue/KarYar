/* ==========================================================================
   KarYar — TypeScript declaration surface (فاز ۱)
   قرارداد تایپ‌شدهٔ API عمومی window.K برای ماژول‌های آینده و ابزارها.
   منبع حقیقت: docs/DATA-MODEL.md و src/core/*.js
   ========================================================================== */

export interface KMeta {
  app: string;
  created: string;
  updated: string;
  rev: number;
}

export interface KProfile {
  name: string;
  title: string;
  email: string;
  phone: string;
  brand: string;
  city: string;
  website: string;
  hourlyRate: number;
  bio: string;
}

export interface KSettings {
  theme: "light" | "dark" | "auto";
  lockMinutes: number;
  currency: string;
  weekStart: number;
  showHolidays: boolean;
  workStart: string;
  workEnd: string;
  pomW: number;
  pomS: number;
  pomL: number;
  pomRounds: number;
  sound: boolean;
  autoSnap: boolean;
  snapKeep: number;
  deadlineWarn: number;
  tz: string[];
  dashOrder: string[];
}

/** ۴۷ مجموعهٔ دادهٔ خط مبنا (docs/DATA-MODEL.md) */
export type KCollectionName =
  | "projects"
  | "tasks"
  | "subtasks"
  | "contacts"
  | "companies"
  | "interactions"
  | "deals"
  | "invoices"
  | "transactions"
  | "timeLogs"
  | "classes"
  | "students"
  | "attendance"
  | "assets"
  | "licenses"
  | "notes"
  | "snippets"
  | "events"
  | "campaigns"
  | "games"
  | "features"
  | "bugs"
  | "sprints"
  | "playtests"
  | "builds"
  | "gameAssets"
  | "storeChecks"
  | "designDocs"
  | "subs"
  | "courses"
  | "books"
  | "studyLogs"
  | "installments"
  | "recurring"
  | "budgets"
  | "venues"
  | "payments"
  | "services"
  | "jobs"
  | "campItems"
  | "focus"
  | "inbox"
  | "activity"
  | "tags"
  | "journal"
  | "quotes"
  | "ideas";

export interface KRecord {
  id: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export type KCollections = {
  [collection in KCollectionName]: KRecord[];
};

export type KData = {
  v: number;
  meta: KMeta;
  profile: KProfile;
  settings: KSettings;
  counters: Record<string, number>;
  stages: KRecord[];
  categories: KRecord[];
  holidays: KRecord[];
  __trash: KRecord[];
} & KCollections;

export interface KNavItem {
  r: string;
  t: string;
  i: string;
  sub?: string;
}

export interface KNavGroup {
  cap: string;
  key: string;
  i: string;
  items: KNavItem[];
}

export interface KShell {
  route: string;
  params: Record<string, unknown>;
  NAV: KNavGroup[];
  flatNav(): KNavItem[];
}

export interface KCrypto {
  available(): boolean;
  ITER: number;
  kek(password: string, salt: Uint8Array, iter?: number): Promise<CryptoKey>;
  newDEK(): Promise<CryptoKey>;
  wrap(kekKey: CryptoKey, dek: CryptoKey): Promise<{ iv: string; ct: string }>;
  unwrap(kekKey: CryptoKey, wrapped: { iv: string; ct: string }): Promise<CryptoKey>;
  encrypt(dek: CryptoKey, obj: unknown): Promise<{ iv: string; ct: string }>;
  decrypt(dek: CryptoKey, blob: { iv: string; ct: string }): Promise<unknown>;
  sha(text: string): Promise<string>;
  recoveryCode(): string;
}

export interface KStore {
  data: KData | null;
  unlocked: boolean;
  col(name: KCollectionName): KRecord[];
  create(
    password: string,
    opts?: { seed?: boolean; data?: Partial<KData>; hint?: string }
  ): Promise<{ code: string }>;
  unlock(password: string): Promise<void>;
  flush(): Promise<void>;
  lock(): Promise<void>;
  setSetting(key: keyof KSettings, value: unknown): void;
  settings(): KSettings;
  profile(): KProfile;
  authGuard(): { fails: number; waitSec: number };
  resetAuthGuard(): void;
  importEncrypted(text: string, password: string): Promise<KData>;
  applyImport(data: unknown): Promise<void>;
}

export interface KPure {
  ids: { uuidv7(now?: number): string };
  numbers: {
    fa(s: unknown): string;
    en(s: unknown): string;
    sep(n: number): string;
    money(n: number, cur?: string | false): string;
    moneyShort(n: number): string;
    num(v: number, d?: number): string;
    pct(a: number, b: number): number;
    clamp(n: number, a: number, b: number): number;
    sum(arr: unknown[], fn?: (x: unknown) => number): number;
  };
  dates: {
    toJ(date: Date): { jy: number; jm: number; jd: number };
    toG(jy: number, jm: number, jd: number): Date;
    toH(date: Date): { hy: number; hm: number; hd: number } | null;
    jalaaliLeap(jy: number): boolean;
    jMonthLen(jy: number, jm: number): number;
    fmtJ(d: Date | string, style?: string): string;
    fmtJw(d: Date | string): string;
    fmtG(d: Date | string): string;
    fmtGl(d: Date | string): string;
    fmtH(d: Date | string): string;
    fmtT(d: Date | string): string;
    fmtDT(d: Date | string): string;
    dayKey(d: Date | string): string;
    fromKey(s: string): Date | null;
    jKey(d: Date | string): string;
    parseJ(s: string): Date | null;
    daysLeft(d: string | null, today?: Date): number | null;
    deadlineLabel(d: string | null, today?: Date): { t: string; c: string; n: number };
    ago(d: string | null, now?: number): string;
    addDays(d: Date, n: number): Date;
    startOfWeek(d: Date): Date;
    J_MONTHS: string[];
    J_MONTHS_S: string[];
    H_MONTHS: string[];
    WD: string[];
    WD_S: string[];
    G_MONTHS: string[];
  };
  finance: {
    invoiceTotal(
      items: Array<{ q?: number; p?: number }>,
      discount?: number,
      tax?: number
    ): { sub: number; discount: number; tax: number; total: number };
    invoiceBalance(inv: KRecord): { total: number; paid: number; due: number };
    pnl(transactions: KRecord[]): { income: number; expense: number; net: number };
  };
  ideas: {
    score(i: KRecord): { raw: number; pct: number; impact: number; effort: number; fit: number };
  };
  pricing: {
    calc(o: KRecord): Record<string, number>;
  };
  ics: {
    esc(s: unknown): string;
    fold(line: string): string;
    dtDate(iso: string): string;
    dtTime(iso: string, time: string): string | null;
    stampUTC(d?: Date): string;
  };
  validate: {
    isPlain(v: unknown): boolean;
    safeKey(k: unknown): boolean;
    clean<T>(v: T, depth?: number): T;
    str(v: unknown, max?: number): string;
    int(v: unknown, min?: number | null, max?: number | null, def?: number): number;
    isoDate(v: unknown): boolean;
    importData(obj: unknown): {
      ok: boolean;
      error?: string;
      data?: Record<string, unknown>;
      collections?: number;
      records?: number;
    };
    BAD_KEYS: string[];
  };
}

export interface KRepo {
  list(
    col: KCollectionName,
    opts?: {
      page?: number;
      pageSize?: number;
      sort?: string;
      dir?: "asc" | "desc";
      filter?: (x: KRecord) => boolean;
      q?: string;
    }
  ): { items: KRecord[]; total: number; page: number; pageSize: number; pages: number };
  get(col: KCollectionName, id: string): KRecord | null;
  insert(col: KCollectionName, obj: Partial<KRecord>): KRecord;
  update(
    col: KCollectionName,
    id: string,
    patch: Partial<KRecord>,
    expectedVersion?: number
  ): KRecord | null;
  remove(col: KCollectionName, id: string): boolean;
  restore(col: KCollectionName, id: string): boolean;
  transaction<T>(fn: (repo: KRepo) => T): T;
  stats(col: KCollectionName): { total: number; deleted: number };
  health(): { issues: number; checks: number };
}

export interface KApi {
  $: (selector: string, root?: Element | Document) => Element | null;
  $$: (selector: string, root?: Element | Document) => Element[];
  esc(s: unknown): string;
  attr(s: unknown): string;
  uid(prefix?: string): string;
  fa(n: number | string): string;
  today(): Date;
  fmtG(d: Date): string;
  fmtJ(d: Date, style?: string): string;
  fmtJw(d: Date): string;
  nowISO(): string;
  go(route: string, params?: Record<string, unknown>): void;
  currentRoute(): string;
  pageDef(route?: string): KNavItem | undefined;
  refresh(): void;
  renderPage(): void;
  toast(msg: string, kind?: "ok" | "err" | "warn" | "info"): void;
  redact(e: unknown): string;
  safeLog(tag: string, e: unknown): void;
  shell: KShell;
  crypto: KCrypto;
  store: KStore;
  pure: KPure;
  repo: KRepo;
  i18n: {
    locale(): string;
    dir(): string;
    setLocale(loc: string): string;
    available(): string[];
    t(key: string, vars?: Record<string, unknown>): string;
  };
}

declare global {
  interface Window {
    K: KApi;
    __KARYAR__: {
      version: string;
      codename: string;
      build: string;
      schema: number;
      publicKey?: string;
    };
  }
}
