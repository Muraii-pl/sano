import { getWebCore } from "@sano/core/web";
import { buttonStyles } from "@sano/ui";
import Link from "next/link";
import { connection } from "next/server";
import { selectProfileAction } from "./actions";

/** Wybór profilu (pierwsze wejście albo „Zmień profil”): lista profili i „Nowy profil”. */
export async function ProfileChooser() {
  await connection();
  const profiles = await getWebCore().profiles.list.execute();
  return (
    <section aria-labelledby="choose-profile" className="flex flex-col gap-4">
      <h2 id="choose-profile" className="text-lg font-bold">
        Kto planuje posiłki?
      </h2>
      {profiles.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {profiles.map((profile) => (
            <li key={profile.id}>
              <form action={selectProfileAction}>
                <input type="hidden" name="profileId" value={profile.id} />
                <button
                  type="submit"
                  className={buttonStyles({
                    variant: "secondary",
                    className: "w-full justify-start",
                  })}
                >
                  {profile.name}
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p>Nie ma jeszcze profili. Utwórz pierwszy: nazwa, cel kcal i posiłki w ciągu dnia.</p>
      )}
      <Link
        href="/profil/nowy"
        className={buttonStyles({ variant: profiles.length > 0 ? "quiet" : "primary" })}
      >
        Nowy profil
      </Link>
    </section>
  );
}
