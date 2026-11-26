import type { Product, ProductId, ProductRepository } from "@sano/domain";
import type { PrismaClient } from "@sano/db";
import { productInclude, toProduct } from "./mappers";

export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByIds(ids: readonly ProductId[]): Promise<Product[]> {
    if (ids.length === 0) return [];
    const records = await this.prisma.product.findMany({
      where: { id: { in: [...ids] } },
      include: productInclude,
    });
    return records.map(toProduct);
  }
}
