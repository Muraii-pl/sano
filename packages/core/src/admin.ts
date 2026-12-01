// Wejście `@sano/core/admin`: fasada panelu admina (tylko serwer).
import "server-only";

export { getAdminCore, type AdminCore } from "./composition/admin";
