// Wejście `@sano/core/web`: fasada aplikacji użytkownika (tylko serwer).
import "server-only";

export { getWebCore, type WebCore } from "./composition/web";
