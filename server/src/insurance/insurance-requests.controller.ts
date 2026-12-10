import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ROLE, type RoleName } from '../auth/roles.constants';
import { Roles } from '../auth/roles.decorator';
import { FindInsuranceQueryDto } from './dto/find-insurance-query.dto';
import {
  DecideInsuranceRequestDto,
  FindInsuranceRequestsQueryDto,
  SubmitInsuranceRequestDto,
} from './dto/insurance-requests.dto';
import { InsuranceCoverageRequestsService } from './insurance-coverage-requests.service';
import { InsuranceRequestsQueryService } from './insurance-requests-query.service';

type AuthenticatedRequest = { user?: { userId: string; role: RoleName } };

function requirePrincipal(request: AuthenticatedRequest) {
  if (!request.user?.userId) throw new UnauthorizedException();
  return request.user;
}

@Controller('insurance/requests')
export class InsuranceRequestsController {
  constructor(
    private readonly requests: InsuranceCoverageRequestsService,
    private readonly queries: InsuranceRequestsQueryService,
  ) {}

  @Roles(ROLE.Cashier)
  @Post()
  async submit(
    @Body() body: SubmitInsuranceRequestDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = requirePrincipal(request);
    const saved = await this.requests.submit({
      memberId: body.memberId,
      kind: body.kind,
      proposedOn: body.proposedOn,
      expectedTermId: body.expectedTermId,
      existingMembershipNumber: body.existingMembershipNumber,
      existingValidUntil: body.existingValidUntil,
      recordedPremium: body.recordedPremium,
      submittedById: actor.userId,
    });
    return this.queries.findOne(saved.id);
  }

  @Roles(ROLE.Cashier)
  @Get('members')
  findMembers(@Query() query: FindInsuranceQueryDto) {
    return this.queries.findMembers(query);
  }

  @Roles(ROLE.Cashier, ROLE.Manager)
  @Get()
  findAll(
    @Query() query: FindInsuranceRequestsQueryDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = requirePrincipal(request);
    const submittedById =
      actor.role === ROLE.Cashier ? actor.userId : undefined;
    return this.queries.findAll(query, submittedById);
  }

  @Roles(ROLE.Manager)
  @Post(':id/approve')
  @HttpCode(200)
  async approve(
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() _body: DecideInsuranceRequestDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = requirePrincipal(request);
    const saved = await this.requests.approve({
      requestId,
      decidedById: actor.userId,
      allowSelfApproval: actor.role === ROLE.Admin,
    });
    return this.queries.findOne(saved.id);
  }

  @Roles(ROLE.Manager)
  @Post(':id/reject')
  @HttpCode(200)
  async reject(
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() _body: DecideInsuranceRequestDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = requirePrincipal(request);
    const saved = await this.requests.reject({
      requestId,
      decidedById: actor.userId,
    });
    return this.queries.findOne(saved.id);
  }
}
