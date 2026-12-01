import type { RecipeGroupRepository } from "@sano/domain";
import type { RecipeGroupDto } from "./dto";

// Osobny plik: odczyt grup używa też web, a jego fasada nie ładuje use case'ów zapisu.
/** Grupy po nazwie, z liczbą przepisów. */
export class ListRecipeGroups {
  constructor(private readonly groups: RecipeGroupRepository) {}

  async execute(): Promise<RecipeGroupDto[]> {
    const groups = await this.groups.findAll();
    const counts = await this.groups.countRecipes(groups.map((g) => g.id));
    return groups.map((g) => ({ id: g.id, name: g.name, recipeCount: counts.get(g.id) ?? 0 }));
  }
}
