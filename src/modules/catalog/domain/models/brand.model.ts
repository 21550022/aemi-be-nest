import { InvalidCatalogItemException } from '../exceptions/catalog.exception.js';

export interface BrandProps {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  isActive: boolean;
}

export class Brand {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly logoUrl: string | null;
  readonly isActive: boolean;

  private constructor(props: BrandProps) {
    this.id = props.id;
    this.name = props.name;
    this.slug = props.slug;
    this.logoUrl = props.logoUrl;
    this.isActive = props.isActive;
  }

  static create(props: BrandProps): Brand {
    const name = props.name.trim();
    const slug = props.slug.trim();

    if (!name) {
      throw new InvalidCatalogItemException('Brand name must not be empty');
    }

    if (!slug) {
      throw new InvalidCatalogItemException('Brand slug must not be empty');
    }

    return new Brand({
      ...props,
      name,
      slug,
    });
  }
}
