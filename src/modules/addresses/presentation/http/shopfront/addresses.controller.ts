import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../../../../../common/decorators/current-user.decorator.js';
import {
  AddressLimitExceededException,
  AddressNotFoundException,
  CannotUnsetDefaultAddressException,
} from '../../../application/exceptions/address.exception.js';
import { AddressesService } from '../../../application/services/addresses.service.js';
import { AddressResponseDto } from './dto/address-response.dto.js';
import { CreateAddressDto } from './dto/create-address.dto.js';
import { UpdateAddressDto } from './dto/update-address.dto.js';

@ApiTags('shopfront/addresses')
@ApiBearerAuth()
@Controller('api/v1/shopfront/addresses')
export class AddressesController {
  constructor(private readonly addressesService: AddressesService) {}

  @Get()
  @ApiOperation({ summary: 'List current user shipping addresses' })
  @ApiOkResponse({ type: [AddressResponseDto] })
  async listAddresses(@CurrentUser() user: AuthenticatedUser): Promise<AddressResponseDto[]> {
    const records = await this.addressesService.listAddresses(user.userId);
    return records.map(record => AddressResponseDto.fromRecord(record));
  }

  @Post()
  @ApiOperation({ summary: 'Create a new shipping address' })
  @ApiCreatedResponse({ type: AddressResponseDto })
  async createAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateAddressDto,
  ): Promise<AddressResponseDto> {
    try {
      const record = await this.addressesService.createAddress(user.userId, body);
      return AddressResponseDto.fromRecord(record);
    } catch (error) {
      if (error instanceof AddressLimitExceededException) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a shipping address or set it as default' })
  @ApiOkResponse({ type: AddressResponseDto })
  @ApiNotFoundResponse({ description: 'Address not found' })
  async updateAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateAddressDto,
  ): Promise<AddressResponseDto> {
    try {
      const record = await this.addressesService.updateAddress(id, user.userId, body);
      return AddressResponseDto.fromRecord(record);
    } catch (error) {
      if (error instanceof AddressNotFoundException) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof CannotUnsetDefaultAddressException) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a shipping address (auto-promotes next default if needed)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Address not found' })
  async deleteAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    try {
      await this.addressesService.deleteAddress(id, user.userId);
    } catch (error) {
      if (error instanceof AddressNotFoundException) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof CannotUnsetDefaultAddressException) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }
}
