import { Column, Entity, getMetadataArgsStorage } from 'typeorm';
import { BaseEntity } from './base.entity.js';

@Entity('sample_items')
class SampleItemEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 100 })
  name: string;
}

describe('BaseEntity', () => {
  it('registers id (uuid), createdAt, updatedAt, and deletedAt columns in TypeORM metadata', () => {
    const storage = getMetadataArgsStorage();
    const columns = storage.columns.filter(
      col => col.target === BaseEntity || col.target === SampleItemEntity,
    );
    const generated = storage.generations.filter(gen => gen.target === BaseEntity);

    const byProperty = new Map(columns.map(col => [col.propertyName, col]));

    expect(byProperty.get('id')?.options).toMatchObject({ primary: true, type: 'uuid' });
    expect(generated.find(gen => gen.propertyName === 'id')?.strategy).toBe('uuid');

    expect(byProperty.get('createdAt')?.mode).toBe('createDate');
    expect(byProperty.get('createdAt')?.options).toMatchObject({
      name: 'created_at',
      type: 'timestamptz',
    });

    expect(byProperty.get('updatedAt')?.mode).toBe('updateDate');
    expect(byProperty.get('updatedAt')?.options).toMatchObject({
      name: 'updated_at',
      type: 'timestamptz',
    });

    expect(byProperty.get('deletedAt')?.mode).toBe('deleteDate');
    expect(byProperty.get('deletedAt')?.options).toMatchObject({
      name: 'deleted_at',
      type: 'timestamptz',
      nullable: true,
    });
  });
});
