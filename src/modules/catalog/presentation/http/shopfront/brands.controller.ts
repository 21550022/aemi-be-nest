import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../../../common/decorators/public.decorator.js';
import {
  CATALOG_QUERY_USE_CASE,
  type CatalogQueryUseCase,
} from '../../../application/interfaces/inbound/catalog-query.interface.js';
import { BrandResponseDto } from './dto/brand-response.dto.js';

@ApiTags('shopfront/catalog')
@Controller('api/v1/shopfront/brands')
export class BrandsController {
  constructor(
    @Inject(CATALOG_QUERY_USE_CASE)
    private readonly catalogQueryUseCase: CatalogQueryUseCase,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List active brands' })
  @ApiOkResponse({ type: [BrandResponseDto] })
  async listBrands(): Promise<BrandResponseDto[]> {
    const brands = await this.catalogQueryUseCase.listBrands();
    return brands.map(brand => BrandResponseDto.fromDomain(brand));
  }
}
