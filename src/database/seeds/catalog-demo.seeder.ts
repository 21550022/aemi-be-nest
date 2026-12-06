import type { DataSource, Repository } from 'typeorm';
import { ProductStatus } from '../../modules/catalog/domain/enums/product-status.enum.js';
import { BrandEntity } from '../../modules/catalog/infrastructure/persistence/entities/brand.entity.js';
import { CategoryEntity } from '../../modules/catalog/infrastructure/persistence/entities/category.entity.js';
import { ProductSkuEntity } from '../../modules/catalog/infrastructure/persistence/entities/product-sku.entity.js';
import { ProductEntity } from '../../modules/catalog/infrastructure/persistence/entities/product.entity.js';
import type { Seeder } from './seed.interface.js';

export class CatalogDemoSeeder implements Seeder {
  readonly name = 'CatalogDemoSeeder';

  async run(dataSource: DataSource): Promise<void> {
    await dataSource.transaction(async manager => {
      const categoryRepo = manager.getRepository(CategoryEntity);
      const brandRepo = manager.getRepository(BrandEntity);
      const productRepo = manager.getRepository(ProductEntity);
      const skuRepo = manager.getRepository(ProductSkuEntity);

      const skincare = await this.upsertCategory(categoryRepo, {
        parentId: null,
        name: 'Chăm sóc da',
        slug: 'cham-soc-da',
        sortOrder: 1,
        isActive: true,
      });

      const serum = await this.upsertCategory(categoryRepo, {
        parentId: skincare.id,
        name: 'Serum & Đặc trị',
        slug: 'serum-dac-tri',
        sortOrder: 2,
        isActive: true,
      });

      const cleanser = await this.upsertCategory(categoryRepo, {
        parentId: skincare.id,
        name: 'Làm sạch & Tẩy trang',
        slug: 'lam-sach-tay-trang',
        sortOrder: 3,
        isActive: true,
      });

      const laRochePosay = await this.upsertBrand(brandRepo, {
        name: 'La Roche-Posay',
        slug: 'la-roche-posay',
        logoUrl: null,
        isActive: true,
      });

      const bioderma = await this.upsertBrand(brandRepo, {
        name: 'Bioderma',
        slug: 'bioderma',
        logoUrl: null,
        isActive: true,
      });

      const hyaluB5 = await this.upsertProduct(productRepo, {
        categoryId: serum.id,
        brandId: laRochePosay.id,
        name: 'Serum Hyalu B5',
        slug: 'serum-hyalu-b5',
        description: 'Tinh chất dưỡng ẩm phục hồi da chuyên sâu với Vitamin B5 & Hyaluronic Acid.',
        thumbnailUrl: null,
        status: ProductStatus.ACTIVE,
      });

      await this.upsertSku(skuRepo, {
        productId: hyaluB5.id,
        skuCode: 'LRP-B5-30ML',
        name: 'Chai 30ml',
        price: '520000',
        compareAtPrice: '680000',
        stockQty: 100,
        minOrderQty: 5,
        isActive: true,
      });

      await this.upsertSku(skuRepo, {
        productId: hyaluB5.id,
        skuCode: 'LRP-B5-50ML',
        name: 'Chai 50ml',
        price: '790000',
        compareAtPrice: '990000',
        stockQty: 40,
        minOrderQty: 3,
        isActive: true,
      });

      const anthelios = await this.upsertProduct(productRepo, {
        categoryId: skincare.id,
        brandId: laRochePosay.id,
        name: 'Kem chống nắng Anthelios UVMune 400',
        slug: 'kem-chong-nang-anthelios-uvmune-400',
        description: 'Chống nắng phổ rộng bảo vệ da khỏi tia UVA dài.',
        thumbnailUrl: null,
        status: ProductStatus.ACTIVE,
      });

      await this.upsertSku(skuRepo, {
        productId: anthelios.id,
        skuCode: 'LRP-ANT-50ML',
        name: 'Tuýp 50ml',
        price: '380000',
        compareAtPrice: '495000',
        stockQty: 0,
        minOrderQty: 3,
        isActive: true,
      });

      const sensibio = await this.upsertProduct(productRepo, {
        categoryId: cleanser.id,
        brandId: bioderma.id,
        name: 'Nước tẩy trang Sensibio H2O',
        slug: 'nuoc-tay-trang-sensibio-h2o',
        description: 'Nước tẩy trang dịu nhẹ dành cho da nhạy cảm.',
        thumbnailUrl: null,
        status: ProductStatus.ACTIVE,
      });

      await this.upsertSku(skuRepo, {
        productId: sensibio.id,
        skuCode: 'BIO-SEN-500ML',
        name: 'Chai 500ml',
        price: '310000',
        compareAtPrice: '420000',
        stockQty: 60,
        minOrderQty: 6,
        isActive: true,
      });

      const draftRetinol = await this.upsertProduct(productRepo, {
        categoryId: serum.id,
        brandId: laRochePosay.id,
        name: 'Serum Retinol B3 (Nháp)',
        slug: 'serum-retinol-b3',
        description: 'Sản phẩm đang chuẩn bị mở bán.',
        thumbnailUrl: null,
        status: ProductStatus.DRAFT,
      });

      await this.upsertSku(skuRepo, {
        productId: draftRetinol.id,
        skuCode: 'LRP-RET-30ML',
        name: 'Chai 30ml',
        price: '650000',
        compareAtPrice: null,
        stockQty: 20,
        minOrderQty: 2,
        isActive: true,
      });
    });
  }

  private async upsertCategory(
    repo: Repository<CategoryEntity>,
    input: Pick<CategoryEntity, 'parentId' | 'name' | 'slug' | 'sortOrder' | 'isActive'>,
  ): Promise<CategoryEntity> {
    const existing = await repo.findOne({ where: { slug: input.slug } });
    if (existing) {
      return existing;
    }
    return repo.save(repo.create(input));
  }

  private async upsertBrand(
    repo: Repository<BrandEntity>,
    input: Pick<BrandEntity, 'name' | 'slug' | 'logoUrl' | 'isActive'>,
  ): Promise<BrandEntity> {
    const existing = await repo.findOne({ where: { slug: input.slug } });
    if (existing) {
      return existing;
    }
    return repo.save(repo.create(input));
  }

  private async upsertProduct(
    repo: Repository<ProductEntity>,
    input: Pick<
      ProductEntity,
      'categoryId' | 'brandId' | 'name' | 'slug' | 'description' | 'thumbnailUrl' | 'status'
    >,
  ): Promise<ProductEntity> {
    const existing = await repo.findOne({ where: { slug: input.slug } });
    if (existing) {
      return existing;
    }
    return repo.save(repo.create(input));
  }

  private async upsertSku(
    repo: Repository<ProductSkuEntity>,
    input: Pick<
      ProductSkuEntity,
      | 'productId'
      | 'skuCode'
      | 'name'
      | 'price'
      | 'compareAtPrice'
      | 'stockQty'
      | 'minOrderQty'
      | 'isActive'
    >,
  ): Promise<ProductSkuEntity> {
    const existing = await repo.findOne({ where: { skuCode: input.skuCode } });
    if (existing) {
      return existing;
    }
    return repo.save(repo.create(input));
  }
}
