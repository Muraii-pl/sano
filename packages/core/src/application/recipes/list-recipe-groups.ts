import type { RecipeGroupRepository } from "@sano/domain";
import type { RecipeGroupDto } from "./dto";

/** Use case: lista grup przepisów. */
export class ListRecipeGroups {
  constructor(private readonly groups: RecipeGroupRepository) {}

  async execute(): Promise<RecipeGroupDto[]> {
    const groups = await this.groups.findAll();
    return groups.map((g) => ({ id: g.id, name: g.name }));
  }
}
