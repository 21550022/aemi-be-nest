import { InvalidCatalogItemException } from '../exceptions/catalog.exception.js';

export interface CategoryProps {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  children?: Category[];
}

export class Category {
  readonly id: string;
  readonly parentId: string | null;
  readonly name: string;
  readonly slug: string;
  readonly sortOrder: number;
  readonly isActive: boolean;
  readonly children: readonly Category[];

  private constructor(props: CategoryProps) {
    this.id = props.id;
    this.parentId = props.parentId;
    this.name = props.name;
    this.slug = props.slug;
    this.sortOrder = props.sortOrder;
    this.isActive = props.isActive;
    this.children = props.children ?? [];
  }

  static create(props: CategoryProps): Category {
    const name = props.name.trim();
    const slug = props.slug.trim();

    if (!name) {
      throw new InvalidCatalogItemException('Category name must not be empty');
    }

    if (!slug) {
      throw new InvalidCatalogItemException('Category slug must not be empty');
    }

    return new Category({
      ...props,
      name,
      slug,
      children: props.children ? [...props.children] : [],
    });
  }

  withChildren(children: readonly Category[]): Category {
    return new Category({
      id: this.id,
      parentId: this.parentId,
      name: this.name,
      slug: this.slug,
      sortOrder: this.sortOrder,
      isActive: this.isActive,
      children: [...children],
    });
  }
}
