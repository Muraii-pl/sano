import { randomUUID } from "node:crypto";
import {
  MealTime,
  Profile,
  type ProfileDetails,
  type ProfileId,
  type ProfileRepository,
  type RecipeGroupId,
  type RecipeGroupRepository,
} from "@sano/domain";
import { z } from "zod";
import { ConflictError, NotFoundError, ValidationError } from "../errors";
import type { ProfileDto, ProfileSummaryDto } from "./dto";
import {
  profileDetailsInput,
  profileIdInput,
  type ProfileDetailsInput,
  type ProfileIdInput,
} from "./profile-input";

/** Use case: profile do ekranu wyboru, po nazwie. */
export class ListProfiles {
  constructor(private readonly profiles: ProfileRepository) {}

  async execute(): Promise<ProfileSummaryDto[]> {
    return (await this.profiles.findAll()).map((p) => ({ id: p.id, name: p.name }));
  }
}

/** Use case: profil z szablonem do ekranu profilu. */
export class GetProfile {
  constructor(private readonly profiles: ProfileRepository) {}

  async execute(rawInput: ProfileIdInput): Promise<ProfileDto> {
    const id = profileIdInput.parse(rawInput).profileId as ProfileId;
    const profile = await this.profiles.findById(id);
    if (!profile) throw new NotFoundError("Profil", id);
    return {
      id: profile.id,
      name: profile.name,
      dailyKcalGoal: profile.dailyKcalGoal,
      version: profile.version!, // profil z bazy zawsze ma wersję
      meals: profile.meals.map((meal) => ({
        name: meal.name,
        time: meal.time.values(),
        groupId: meal.groupId,
      })),
    };
  }
}

/** Use case: nowy profil (zakłada go użytkownik w web, ADR 005). */
export class CreateProfile {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly groups: RecipeGroupRepository,
  ) {}

  async execute(rawInput: ProfileDetailsInput): Promise<{ id: string }> {
    const input = profileDetailsInput.parse(rawInput);
    await assertNameFree(this.profiles, input.name);
    await assertGroupsExist(this.groups, input.meals);
    const profile = Profile.create({ ...toDetails(input), id: randomUUID() as ProfileId });
    await this.profiles.save(profile);
    return { id: profile.id };
  }
}

export const updateProfileInput = profileDetailsInput.extend({
  profileId: z.uuid(),
  version: z.iso.datetime(),
});
export type UpdateProfileInput = z.input<typeof updateProfileInput>;

/** Use case: zmiana nazwy, celu kcal i szablonu. Zapisane dni się nie zmieniają (kopia). */
export class UpdateProfile {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly groups: RecipeGroupRepository,
  ) {}

  async execute(rawInput: UpdateProfileInput): Promise<void> {
    const input = updateProfileInput.parse(rawInput);
    const id = input.profileId as ProfileId;
    const profile = await this.profiles.findById(id);
    if (!profile) throw new NotFoundError("Profil", id);
    if (profile.version !== input.version) {
      throw new ConflictError(
        "Profil zmienił się w międzyczasie (np. w innej karcie). Odśwież stronę: niezapisane zmiany trzeba będzie wprowadzić ponownie.",
      );
    }
    await assertNameFree(this.profiles, input.name, id);
    await assertGroupsExist(this.groups, input.meals);
    await this.profiles.save(profile.update(toDetails(input)), input.version);
  }
}

async function assertNameFree(profiles: ProfileRepository, name: string, exceptId?: ProfileId) {
  if (await profiles.isNameTaken(name, exceptId)) {
    throw new ConflictError(`Profil „${name.trim()}” już istnieje`, "name");
  }
}

async function assertGroupsExist(
  groups: RecipeGroupRepository,
  meals: readonly { groupId: string }[],
): Promise<void> {
  const existing = new Set<string>((await groups.findAll()).map((g) => g.id));
  const fieldErrors: Record<string, string> = {};
  meals.forEach((meal, index) => {
    if (!existing.has(meal.groupId)) {
      fieldErrors[`meals.${index}.groupId`] =
        "Ta grupa nie istnieje (mogła zostać usunięta). Wybierz inną.";
    }
  });
  if (Object.keys(fieldErrors).length > 0) throw new ValidationError(fieldErrors);
}

function toDetails(input: z.output<typeof profileDetailsInput>): ProfileDetails {
  return {
    name: input.name,
    dailyKcalGoal: input.dailyKcalGoal,
    meals: input.meals.map((meal) => ({
      name: meal.name,
      time: MealTime.of({ kind: meal.timeKind, from: meal.timeFrom, to: meal.timeTo }),
      groupId: meal.groupId as RecipeGroupId,
    })),
  };
}
