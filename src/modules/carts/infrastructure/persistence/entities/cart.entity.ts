import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from '../../../../../common/entities/base.entity.js';
import { CartItemEntity } from './cart-item.entity.js';

@Entity({ name: 'carts' })
export class CartEntity extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId: string;

  @OneToMany(() => CartItemEntity, item => item.cart)
  items?: CartItemEntity[];
}
