import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { UserDocument } from '../users/schemas/user.schema';
import { SalesService } from './sales.service';
import { CreateSaleDto } from './dto/create-sale.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { QuerySalesDto } from './dto/query-sales.dto';
import { ReverseSaleDto } from './dto/reverse-sale.dto';

@Controller('sales')
@UseGuards(JwtAuthGuard)
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  @Post()
  create(@Body() dto: CreateSaleDto, @CurrentUser() user: UserDocument) {
    return this.salesService.create(dto, user._id as Types.ObjectId);
  }

  @Get()
  findAll(@Query() query: QuerySalesDto) {
    return this.salesService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.salesService.findOne(id);
  }

  @Patch(':id')
  updateDraft(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateSaleDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.salesService.updateDraft(id, dto, user._id as Types.ObjectId);
  }

  @Post(':id/finalize')
  finalize(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: UserDocument,
  ) {
    return this.salesService.finalize(id, user._id as Types.ObjectId);
  }

  @Post(':id/reverse')
  reverse(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ReverseSaleDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.salesService.reverse(id, dto, user._id as Types.ObjectId);
  }
}
