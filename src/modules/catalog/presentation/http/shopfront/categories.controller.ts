import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../../../common/decorators/public.decorator.js';
import {
  CATALOG_QUERY_USE_CASE,
  type CatalogQueryUseCase,
} from '../../../application/interfaces/inbound/catalog-query.interface.js';
import { CategoryResponseDto } from './dto/category-response.dto.js';

@ApiTags('shopfront/catalog')
@Controller('api/v1/shopfront/categories')
export class CategoriesController {
  constructor(
    @Inject(CATALOG_QUERY_USE_CASE)
    private readonly catalogQueryUseCase: CatalogQueryUseCase,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List active categories in tree structure' })
  @ApiOkResponse({ type: [CategoryResponseDto] })
  async listCategories(): Promise<CategoryResponseDto[]> {
    const categories = await this.catalogQueryUseCase.listCategories();
    return categories.map(category => CategoryResponseDto.fromDomain(category));
  }
}
