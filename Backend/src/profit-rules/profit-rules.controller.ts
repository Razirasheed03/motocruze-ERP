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
import { ProfitRulesService } from './profit-rules.service';
import { CreateProfitRuleDto } from './dto/create-profit-rule.dto';
import { UpdateProfitRuleDto } from './dto/update-profit-rule.dto';

@Controller('profit-rules')
@UseGuards(JwtAuthGuard)
export class ProfitRulesController {
  constructor(private readonly profitRulesService: ProfitRulesService) {}

  @Post()
  create(
    @Body() dto: CreateProfitRuleDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.profitRulesService.create(dto, user._id as Types.ObjectId);
  }

  @Get()
  findAll(@Query('branchId') branchId?: string) {
    return this.profitRulesService.findAll(branchId);
  }

  @Patch(':id')
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateProfitRuleDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.profitRulesService.update(id, dto, user._id as Types.ObjectId);
  }
}
