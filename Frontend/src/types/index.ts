export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  profileImage?: string;
  role: 'ADMIN' | 'PARTNER';
}

export interface Branch {
  _id: string;
  name: string;
  code: string;
  isActive: boolean;
}

export type BranchFilter = 'all' | string;

export interface ApiError {
  statusCode: number;
  message: string;
  timestamp: string;
}

export type FuelType = 'PETROL' | 'DIESEL' | 'CNG' | 'ELECTRIC' | 'OTHER';
export type TransmissionType = 'MANUAL' | 'AUTOMATIC' | 'OTHER';
export type VehicleStatus = 'AVAILABLE' | 'RESERVED' | 'SOLD' | 'INACTIVE';

export type OwnershipTransferStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

export type ExpenseScope = 'VEHICLE' | 'GENERAL';
export type ExpenseCategory =
  | 'PETROL'
  | 'INSURANCE'
  | 'MECHANICAL'
  | 'SERVICE'
  | 'CLEANING'
  | 'TRANSPORT'
  | 'DOCUMENTATION'
  | 'ADVERTISEMENT'
  | 'OFFICE'
  | 'OTHER';
export type PaymentMethod =
  | 'CASH'
  | 'BANK_TRANSFER'
  | 'UPI'
  | 'CARD'
  | 'OTHER';

export interface PopulatedRef {
  _id: string;
  name: string;
  code?: string;
  email?: string;
}

export interface VehicleSummaryRef {
  _id: string;
  registrationNumber: string;
  make: string;
  model: string;
  variant?: string;
  manufacturingYear: number;
  status?: VehicleStatus;
}

export interface PurchaseSummaryRef {
  _id: string;
  purchaseDate: string;
  purchasePrice: number;
  sellerName: string;
  sellerPhone?: string;
  sellerAddress?: string;
  sellerNotes?: string;
  ownershipTransferStatus?: OwnershipTransferStatus;
  notes?: string;
}

export interface Vehicle {
  _id: string;
  branchId: PopulatedRef;
  purchaseId?: PurchaseSummaryRef;
  registrationNumber: string;
  make: string;
  model: string;
  variant?: string;
  manufacturingYear: number;
  fuelType: FuelType;
  transmission: TransmissionType;
  color?: string;
  odometer: number;
  ownershipCount?: number;
  chassisNumber?: string;
  engineNumber?: string;
  description?: string;
  imageUrl?: string;
  status: VehicleStatus;
  createdBy?: PopulatedRef;
  updatedBy?: PopulatedRef;
  createdAt: string;
  updatedAt: string;
}

export interface Purchase {
  _id: string;
  branchId: PopulatedRef;
  vehicleId: VehicleSummaryRef | Vehicle;
  purchaseDate: string;
  purchasePrice: number;
  sellerName: string;
  sellerPhone?: string;
  sellerAddress?: string;
  sellerNotes?: string;
  ownershipTransferStatus?: OwnershipTransferStatus;
  notes?: string;
  createdBy?: PopulatedRef;
  updatedBy?: PopulatedRef;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  _id: string;
  branchId: PopulatedRef;
  scope: ExpenseScope;
  vehicleId?: VehicleSummaryRef;
  category: ExpenseCategory;
  description: string;
  amount: number;
  expenseDate: string;
  paidBy?: PopulatedRef;
  paymentMethod: PaymentMethod;
  notes?: string;
  receiptUrl?: string;
  createdBy?: PopulatedRef;
  updatedBy?: PopulatedRef;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ExpensesListResponse extends PaginatedResponse<Expense> {
  totalAmountPaise: number;
}

export interface VehicleDetailResponse {
  vehicle: Vehicle;
  expenses: Expense[];
  totalExpensesPaise: number;
  purchasePricePaise: number;
  totalRecordedInvestmentPaise: number;
}

export interface DashboardSummary {
  availableVehicles: number;
  totalVehicles: number;
  totalPurchaseInvestmentPaise: number;
  totalVehicleExpensesPaise: number;
  totalSales: number;
  totalSaleRevenuePaise: number;
  totalRealizedProfitPaise: number;
  totalVehicleLossesPaise: number;
  pendingProfitAllocationsPaise: number;
  recentPurchases: Purchase[];
  recentExpenses: Expense[];
  recentSales: Sale[];
}

export type SaleStatus = 'DRAFT' | 'FINALIZED' | 'REVERSED';
export type ProfitOutcome = 'PROFIT' | 'BREAKEVEN' | 'LOSS_REVIEW_REQUIRED';
export type RecipientType = 'RAZI' | 'NADEEM' | 'COMPANY';
export type ProfitAllocationStatus =
  | 'PENDING'
  | 'PARTIALLY_SETTLED'
  | 'SETTLED'
  | 'REVERSED';

export interface SaleProfitSnapshot {
  purchasePricePaise: number;
  totalExpensesPaise: number;
  totalInvestmentPaise: number;
  salePricePaise: number;
  profitPaise: number;
  calculatedAt: string;
  profitOutcome: ProfitOutcome;
}

export interface Sale {
  _id: string;
  branchId: PopulatedRef;
  vehicleId: VehicleSummaryRef | Vehicle;
  saleDate: string;
  salePrice: number;
  buyerName: string;
  buyerPhone?: string;
  buyerAddress?: string;
  paymentNotes?: string;
  notes?: string;
  status: SaleStatus;
  snapshot?: SaleProfitSnapshot;
  previousVehicleStatus?: VehicleStatus;
  finalizedBy?: PopulatedRef;
  finalizedAt?: string;
  reversedBy?: PopulatedRef;
  reversedAt?: string;
  reversalReason?: string;
  createdBy?: PopulatedRef;
  updatedBy?: PopulatedRef;
  createdAt: string;
  updatedAt: string;
}

export interface ProfitRule {
  _id: string;
  branchId: PopulatedRef;
  raziPercentage: number;
  nadeemPercentage: number;
  companyPercentage: number;
  effectiveFrom: string;
  isActive: boolean;
  createdBy?: PopulatedRef;
  updatedBy?: PopulatedRef;
  createdAt: string;
  updatedAt: string;
}

export interface ProfitAllocation {
  _id: string;
  saleId: string;
  branchId: string;
  recipientType: RecipientType;
  recipientUserId?: PopulatedRef;
  percentage: number;
  amountPaise: number;
  settledAmountPaise: number;
  ruleId: string;
  ruleSnapshot: {
    raziPercentage: number;
    nadeemPercentage: number;
    companyPercentage: number;
    effectiveFrom: string;
  };
  status: ProfitAllocationStatus;
  createdAt: string;
}

export interface SaleDetailResponse {
  sale: Sale;
  purchase: Purchase | null;
  eligibleExpenses: Expense[];
  postSaleExpenses: Expense[];
  allocations: ProfitAllocation[];
  applicableRule: ProfitRule | null;
}

export type SalesPaginatedResponse = PaginatedResponse<Sale>;

export interface ReportSummary {
  salesCount: number;
  totalSaleRevenuePaise: number;
  totalInvestmentPaise: number;
  totalRealizedProfitPaise: number;
  totalLossesPaise: number;
  raziAllocatedPaise: number;
  nadeemAllocatedPaise: number;
  companyAllocatedPaise: number;
}

export type AccountType = 'CASH' | 'BANK' | 'UPI';

export interface Account {
  _id: string;
  name: string;
  type: AccountType;
  branchId?: PopulatedRef;
  accountNumber?: string;
  bankName?: string;
  openingBalance: number;
  currentBalance: number;
  isActive: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type TransactionType =
  | 'CUSTOMER_SALE_PAYMENT'
  | 'CUSTOMER_PAYMENT_REFUND'
  | 'PARTNER_PROFIT_SETTLEMENT'
  | 'PARTNER_REIMBURSEMENT'
  | 'PARTNER_CAPITAL_CONTRIBUTION'
  | 'PARTNER_WITHDRAWAL'
  | 'COMPANY_FUND_WITHDRAWAL'
  | 'COMPANY_FUND_ADDITION'
  | 'EXPENSE_PAYMENT'
  | 'PURCHASE_PAYMENT'
  | 'INTERNAL_TRANSFER'
  | 'ADJUSTMENT'
  | 'TRANSACTION_REVERSAL';

export type TransactionStatus = 'POSTED' | 'REVERSED';

export type TransactionPaymentMethod =
  | 'CASH'
  | 'BANK_TRANSFER'
  | 'UPI'
  | 'CHEQUE'
  | 'OTHER';

export interface Transaction {
  _id: string;
  transactionNumber: string;
  type: TransactionType;
  amountPaise: number;
  transactionDate: string;
  sourceAccountId?: PopulatedRef & { type: AccountType; accountNumber?: string };
  destinationAccountId?: PopulatedRef & { type: AccountType; accountNumber?: string };
  branchId: PopulatedRef;
  partnerUserId?: PopulatedRef;
  saleId?: PopulatedRef & { buyerName?: string; salePrice?: number };
  vehicleId?: VehicleSummaryRef;
  expenseId?: PopulatedRef;
  allocationId?: PopulatedRef;
  paymentMethod: TransactionPaymentMethod;
  referenceNumber?: string;
  description: string;
  notes?: string;
  receiptUrl?: string;
  status: TransactionStatus;
  reversalTransactionId?: PopulatedRef;
  reversalReason?: string;
  reversedAt?: string;
  reversedBy?: PopulatedRef;
  createdBy?: PopulatedRef;
  updatedBy?: PopulatedRef;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerBalanceSummary {
  userId: string;
  name: string;
  email: string;
  recipientType: RecipientType;
  profitAllocatedPaise: number;
  profitSettledPaise: number;
  profitPayablePaise: number;
  reimbursementsEntitledPaise: number;
  reimbursementsPaidPaise: number;
  reimbursementsPayablePaise: number;
  capitalContributedPaise: number;
  capitalWithdrawnPaise: number;
  netCapitalPaise: number;
  totalNetPayablePaise: number;
}

export interface CompanyFundSummary {
  allocatedPaise: number;
  additionsPaise: number;
  withdrawalsPaise: number;
  balancePaise: number;
}

export interface FinanceOverviewResponse {
  totalCashPaise: number;
  totalBankPaise: number;
  totalReceivablesPaise: number;
  companyFund: CompanyFundSummary;
  partnerBalances: PartnerBalanceSummary[];
  recentTransactions: Transaction[];
  accounts: Account[];
}

export interface PartnerLedgerResponse {
  partner: {
    id: string;
    name: string;
    email: string;
    recipientType: RecipientType;
  };
  summary: {
    profitAllocatedPaise: number;
    profitSettledPaise: number;
    profitPayablePaise: number;
    reimbursementsEntitledPaise: number;
    reimbursementsPaidPaise: number;
    reimbursementsPayablePaise: number;
    capitalContributedPaise: number;
    capitalWithdrawnPaise: number;
    netCapitalPaise: number;
    totalNetPayablePaise: number;
  };
  allocations: ProfitAllocation[];
  transactions: Transaction[];
  expensesPaid: Expense[];
}

export interface CompanyFundLedgerResponse {
  summary: {
    totalAllocatedPaise: number;
    totalAdditionsPaise: number;
    totalWithdrawalsPaise: number;
    currentBalancePaise: number;
  };
  allocations: ProfitAllocation[];
  transactions: Transaction[];
}

export interface CustomerReceivableItem {
  saleId: string;
  saleDate: string;
  salePricePaise: number;
  totalPaidPaise: number;
  balanceDuePaise: number;
  paymentStatus: 'PAID' | 'PARTIALLY_PAID' | 'UNPAID';
  buyerName: string;
  buyerPhone?: string;
  branch: PopulatedRef;
  vehicle: VehicleSummaryRef;
  lastPaymentDate?: string;
  paymentsCount: number;
}

export interface ReconciliationAccountItem {
  accountId: string;
  accountName: string;
  accountType: AccountType;
  openingBalancePaise: number;
  totalCreditsPaise: number;
  totalDebitsPaise: number;
  computedBalancePaise: number;
  actualCurrentBalancePaise: number;
  discrepancyPaise: number;
  isReconciled: boolean;
}

export interface ReconciliationResponse {
  reconciliations: ReconciliationAccountItem[];
  allReconciled: boolean;
}
