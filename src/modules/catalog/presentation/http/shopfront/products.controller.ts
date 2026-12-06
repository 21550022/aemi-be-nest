import { Controller, Get, Inject, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../../../common/decorators/public.decorator.js';
import {
  CATALOG_QUERY_USE_CASE,
  type CatalogQueryUseCase,
} from '../../../application/interfaces/inbound/catalog-query.interface.js';
import { ProductNotFoundException } from '../../../domain/exceptions/catalog.exception.js';
import { ListProductsQueryDto } from './dto/list-products-query.dto.js';
import { PaginatedProductsResponseDto, ProductResponseDto } from './dto/product-response.dto.js';

@ApiTags('shopfront/catalog')
@Controller('api/v1/shopfront/products')
export class ProductsController {
  constructor(
    @Inject(CATALOG_QUERY_USE_CASE)
    private readonly catalogQueryUseCase: CatalogQueryUseCase,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List active shopfront products with filters and pagination' })
  @ApiOkResponse({ type: PaginatedProductsResponseDto })
  async listProducts(@Query() query: ListProductsQueryDto): Promise<PaginatedProductsResponseDto> {
    const result = await this.catalogQueryUseCase.listProducts(query);
    return PaginatedProductsResponseDto.fromResult(result);
  }

  @Public()
  @Get(':slug')
  @ApiOperation({ summary: 'Get active product detail by slug' })
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiNotFoundResponse({ description: 'Product not found or inactive' })
  async getProductBySlug(@Param('slug') slug: string): Promise<ProductResponseDto> {
    try {
      const product = await this.catalogQueryUseCase.getProductBySlug(slug);
      return ProductResponseDto.fromDomain(product);
    } catch (error) {
      if (error instanceof ProductNotFoundException) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }
}
