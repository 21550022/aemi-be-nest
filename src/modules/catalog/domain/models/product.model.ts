import { ProductStatus } from '../enums/product-status.enum.js';
import { InvalidCatalogItemException } from '../exceptions/catalog.exception.js';
import type { Brand } from './brand.model.js';
import type { Category } from './category.model.js';
import type { ProductSku } from './product-sku.model.js';

export interface CreateProductProps {
  id: string;
  categoryId: string;
  brandId: string;
  name: string;
  slug: string;
  description: string | null;
  thumbnailUrl: string | null;
  status: ProductStatus;
  category?: Category;
  brand?: Brand;
  skus?: readonly ProductSku[];
}

export class Product {
  readonly id: string;
  readonly categoryId: string;
  readonly brandId: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string | null;
  readonly thumbnailUrl: string | null;
  readonly status: ProductStatus;
  readonly category?: Category;
  readonly brand?: Brand;
  readonly skus: readonly ProductSku[];

  private constructor(props: CreateProductProps) {
    this.id = props.id;
    this.categoryId = props.categoryId;
    this.brandId = props.brandId;
    this.name = props.name;
    this.slug = props.slug;
    this.description = props.description;
    this.thumbnailUrl = props.thumbnailUrl;
    this.status = props.status;
    this.category = props.category;
    this.brand = props.brand;
    this.skus = props.skus ? [...props.skus] : [];
  }

  static create(props: CreateProductProps): Product {
    const name = props.name.trim();
    const slug = props.slug.trim();

    if (!name) {
      throw new InvalidCatalogItemException('Product name must not be empty');
    }

    if (!slug) {
      throw new InvalidCatalogItemException('Product slug must not be empty');
    }

    return new Product({
      ...props,
      name,
      slug,
    });
  }

  activeSkus(): readonly ProductSku[] {
    return this.skus.filter(sku => sku.isActive);
  }

  isVisibleOnShopfront(): boolean {
    return this.status === ProductStatus.ACTIVE && this.activeSkus().length > 0;
  }
}
