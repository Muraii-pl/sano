import type { ProfileId } from "@sano/domain";
import type { PrismaClient } from "@sano/db";
import pg from "pg";
import type { ShoppingListEvents } from "../application/shopping-list-events";

/** Kanał Postgresa; treść: `<profileId>` albo `<profileId>|<origin>`. */
const CHANNEL = "sano_shopping_list";
/** Przerwy między próbami ponownego połączenia słuchacza (ostatnia się powtarza). */
const RECONNECT_DELAYS_MS = [2000, 4000, 8000, 15000, 30000];
/** `origin` to identyfikator karty (UUID); dłuższy nie trafia do powiadomienia. */
const MAX_ORIGIN_LENGTH = 64;

type Listener = (origin: string | undefined) => void;

/**
 * Powiadomienia o zmianach list zakupów przez Postgres `LISTEN/NOTIFY` (SSE, ADR 010).
 * Wysyłka przez Prisma (`pg_notify`), słuchanie przez jedno osobne połączenie `pg` na proces,
 * otwierane leniwie przy pierwszym subskrybencie. Subskrybenci w pamięci procesu, po profilu.
 * Po zerwaniu połączenia (błąd albo zamknięcie, np. restart bazy) słuchacz łączy się ponownie
 * z rosnącą przerwą, dopóki ktoś słucha, a po udanym połączeniu wysyła sygnał wszystkim
 * (zdarzenia z przerwy mogły przepaść). Działa też przy kilku procesach na tej samej bazie.
 */
export class PostgresShoppingListEvents implements ShoppingListEvents {
  private readonly listeners = new Map<string, Set<Listener>>();
  private client: Promise<pg.Client> | undefined;
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly connectionString: string,
  ) {}

  async publish(profileId: ProfileId, origin?: string): Promise<void> {
    const payload =
      origin && origin.length <= MAX_ORIGIN_LENGTH && !origin.includes("|")
        ? `${profileId}|${origin}`
        : profileId;
    await this.prisma.$executeRaw`SELECT pg_notify(${CHANNEL}, ${payload})`;
  }

  async subscribe(profileIds: readonly ProfileId[], onChange: Listener): Promise<() => void> {
    for (const profileId of profileIds) {
      const set = this.listeners.get(profileId) ?? new Set();
      set.add(onChange);
      this.listeners.set(profileId, set);
    }
    const unsubscribe = () => {
      for (const profileId of profileIds) {
        const set = this.listeners.get(profileId);
        set?.delete(onChange);
        if (set?.size === 0) this.listeners.delete(profileId);
      }
    };
    try {
      await this.connect();
    } catch (error) {
      // Bez połączenia nie słuchamy: subskrybent nie może zostać w pamięci.
      unsubscribe();
      throw error;
    }
    return unsubscribe;
  }

  private connect(): Promise<pg.Client> {
    this.client ??= this.open().catch((error: unknown) => {
      this.client = undefined;
      throw error;
    });
    return this.client;
  }

  private async open(): Promise<pg.Client> {
    const client = new pg.Client({ connectionString: this.connectionString });
    client.on("notification", (message) => {
      if (message.channel !== CHANNEL || !message.payload) return;
      const [profileId = "", origin] = message.payload.split("|");
      for (const onChange of this.listeners.get(profileId) ?? []) onChange(origin);
    });
    let lost = false;
    const onLost = (error?: Error) => {
      if (lost) return;
      lost = true;
      if (error) console.error("Słuchacz list zakupów stracił połączenie", error);
      this.client = undefined;
      client.end().catch(() => {});
      this.scheduleReconnect(0);
    };
    client.on("error", onLost);
    client.on("end", () => onLost());
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);
    return client;
  }

  private scheduleReconnect(attempt: number): void {
    if (this.reconnectTimer) return;
    const delay = RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)];
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      if (this.listeners.size === 0) return; // nikt nie słucha: połączy się przy subskrypcji
      this.connect()
        .then(() => this.notifyAll())
        .catch(() => this.scheduleReconnect(attempt + 1));
    }, delay);
  }

  private notifyAll(): void {
    const all = new Set([...this.listeners.values()].flatMap((set) => [...set]));
    for (const onChange of all) onChange(undefined);
  }
}
