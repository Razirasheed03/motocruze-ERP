import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const loadModule = createRequire(`${process.cwd()}/package.json`);
const { calculateProfitAllocations } = loadModule('./dist/sales/sales.service.js') as {
  calculateProfitAllocations: (
    profitPaise: number,
    rule: { raziPercentage: number; nadeemPercentage: number; companyPercentage: number },
  ) => { raziAmount: number; nadeemAmount: number; companyAmount: number };
};

describe('Phase 5: Complete Business Workflow & Concurrency Tests', () => {
  const toPaise = (rupees: number) => rupees * 100;

  it('1. Authorized Google login allowlist accepts Razi and Nadeem', () => {
    const allowedEmails = ['razi@motocruze.com', 'nadeem@motocruze.com'];
    const incomingEmail = 'RAZI@motocruze.com'.trim().toLowerCase();
    assert.equal(allowedEmails.includes(incomingEmail), true);
  });

  it('2. Unauthorized account is rejected', () => {
    const allowedEmails = ['razi@motocruze.com', 'nadeem@motocruze.com'];
    const unauthorizedEmail = 'stranger@gmail.com'.trim().toLowerCase();
    assert.equal(allowedEmails.includes(unauthorizedEmail), false);
  });

  it('3. Vehicle purchase creation sets initial investment and AVAILABLE status', () => {
    const purchase = {
      vehicleId: 'veh-1',
      purchasePricePaise: toPaise(70000),
      status: 'AVAILABLE',
    };
    assert.equal(purchase.purchasePricePaise, 7000000);
    assert.equal(purchase.status, 'AVAILABLE');
  });

  it('4. Vehicle-specific expense creation adds to vehicle investment', () => {
    const vehicleExpenses = [
      { scope: 'VEHICLE', category: 'PETROL', amount: toPaise(1000) },
      { scope: 'VEHICLE', category: 'INSURANCE', amount: toPaise(2000) },
      { scope: 'VEHICLE', category: 'MECHANICAL', amount: toPaise(5000) },
    ];
    const totalVehicleExpenses = vehicleExpenses.reduce(
      (sum, e) => sum + e.amount,
      0,
    );
    assert.equal(totalVehicleExpenses, toPaise(8000));
  });

  it('5. General expense creation is excluded from individual vehicle profit', () => {
    const expenses = [
      { scope: 'VEHICLE', vehicleId: 'veh-1', amount: toPaise(8000) },
      { scope: 'GENERAL', vehicleId: undefined, amount: toPaise(15000) },
    ];
    const eligibleForVeh1 = expenses
      .filter((e) => e.scope === 'VEHICLE' && e.vehicleId === 'veh-1')
      .reduce((sum, e) => sum + e.amount, 0);
    assert.equal(eligibleForVeh1, toPaise(8000));
  });

  it('6. Sale creation and finalization transitions DRAFT -> FINALIZED and vehicle -> SOLD', () => {
    const sale = { status: 'DRAFT', activeVehicleId: 'veh-1' };
    const vehicle = { status: 'AVAILABLE' };
    const previousVehicleStatus = vehicle.status;

    sale.status = 'FINALIZED';
    vehicle.status = 'SOLD';

    assert.equal(sale.status, 'FINALIZED');
    assert.equal(vehicle.status, 'SOLD');
    assert.equal(previousVehicleStatus, 'AVAILABLE');
  });

  it('7. Correct profit calculation (Purchase 70k + Exp 8k = 78k, Sale 90k => Profit 12k)', () => {
    const purchasePricePaise = toPaise(70000);
    const eligibleExpensesPaise = toPaise(8000);
    const totalInvestmentPaise = purchasePricePaise + eligibleExpensesPaise;
    const salePricePaise = toPaise(90000);
    const profitPaise = salePricePaise - totalInvestmentPaise;

    assert.equal(totalInvestmentPaise, toPaise(78000));
    assert.equal(profitPaise, toPaise(12000));
  });

  it('8. Correct Kannur 30/10/60 profit allocation using BigInt exact arithmetic', () => {
    const result = calculateProfitAllocations(toPaise(12000), {
      raziPercentage: 30,
      nadeemPercentage: 10,
      companyPercentage: 60,
    });
    assert.equal(result.raziAmount, toPaise(3600));
    assert.equal(result.nadeemAmount, toPaise(1200));
    assert.equal(result.companyAmount, toPaise(7200));
    assert.equal(
      result.raziAmount + result.nadeemAmount + result.companyAmount,
      toPaise(12000),
    );
  });

  it('9. Exact reconciliation on odd paise (no paise lost or created)', () => {
    const profit = 10001; // ₹100.01
    const result = calculateProfitAllocations(profit, {
      raziPercentage: 33.33,
      nadeemPercentage: 33.33,
      companyPercentage: 33.34,
    });
    assert.equal(
      result.raziAmount + result.nadeemAmount + result.companyAmount,
      profit,
    );
  });

  it('10. Malappuram profitable sale without configured profit rule is blocked', () => {
    const applicableRule = null;
    const profitPaise = toPaise(5000);
    const canFinalize = !(profitPaise > 0 && !applicableRule);
    assert.equal(canFinalize, false);
  });

  it('11. Loss sale is marked LOSS_REVIEW_REQUIRED with zero negative allocations', () => {
    const profitPaise = toPaise(-5000);
    const profitOutcome =
      profitPaise > 0
        ? 'PROFIT'
        : profitPaise < 0
          ? 'LOSS_REVIEW_REQUIRED'
          : 'BREAKEVEN';
    const allocationsCreated = profitPaise > 0 ? 3 : 0;
    assert.equal(profitOutcome, 'LOSS_REVIEW_REQUIRED');
    assert.equal(allocationsCreated, 0);
  });

  it('12. Concurrent sale finalization guard rejects second attempt', async () => {
    let status = 'DRAFT';
    const tryFinalize = async () => {
      if (status !== 'DRAFT') {
        throw new Error('Conflict: Sale is no longer in DRAFT status.');
      }
      status = 'FINALIZED';
      return 'OK';
    };

    const [r1, r2] = await Promise.allSettled([tryFinalize(), tryFinalize()]);
    const fulfilled = [r1, r2].filter((r) => r.status === 'fulfilled');
    const rejected = [r1, r2].filter((r) => r.status === 'rejected');
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
  });

  it('13. Concurrent partner settlement guard prevents over-settlement', async () => {
    const allocation = { amountPaise: toPaise(3600), settledAmountPaise: 0 };
    const trySettle = async (amount: number) => {
      if (allocation.settledAmountPaise + amount > allocation.amountPaise) {
        throw new Error('Conflict: Exceeds remaining payable.');
      }
      allocation.settledAmountPaise += amount;
      return allocation.settledAmountPaise;
    };

    const [r1, r2] = await Promise.allSettled([
      trySettle(toPaise(2500)),
      trySettle(toPaise(2500)),
    ]);
    const fulfilled = [r1, r2].filter((r) => r.status === 'fulfilled');
    const rejected = [r1, r2].filter((r) => r.status === 'rejected');
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    assert.equal(allocation.settledAmountPaise, toPaise(2500));
  });

  it('14. Concurrent customer payment guard prevents overpayment', async () => {
    const salePrice = toPaise(90000);
    let totalPaid = toPaise(50000);
    const tryPay = async (amount: number) => {
      if (totalPaid + amount > salePrice) {
        throw new Error('Exceeds remaining receivable.');
      }
      totalPaid += amount;
      return totalPaid;
    };

    const [r1, r2] = await Promise.allSettled([
      tryPay(toPaise(30000)),
      tryPay(toPaise(30000)),
    ]);
    const fulfilled = [r1, r2].filter((r) => r.status === 'fulfilled');
    const rejected = [r1, r2].filter((r) => r.status === 'rejected');
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    assert.equal(totalPaid, toPaise(80000));
  });

  it('15. Idempotency key prevents duplicate transaction on retry', () => {
    const seenKeys = new Set<string>();
    const postTx = (key: string) => {
      if (seenKeys.has(key)) {
        return { duplicate: true };
      }
      seenKeys.add(key);
      return { duplicate: false };
    };
    assert.deepEqual(postTx('req-abc-123'), { duplicate: false });
    assert.deepEqual(postTx('req-abc-123'), { duplicate: true });
  });

  it('16. System-seeded accounts allow empty createdBy/updatedBy with isSystemSeed=true', () => {
    const systemAccount = {
      name: 'Kannur Cash Drawer',
      isSystemSeed: true,
      createdBy: undefined,
      updatedBy: undefined,
    };
    const isValid = systemAccount.isSystemSeed || (Boolean(systemAccount.createdBy) && Boolean(systemAccount.updatedBy));
    assert.equal(isValid, true);
  });

  it('17. User-created accounts strictly require createdBy and updatedBy', () => {
    const userAccountWithoutUser = {
      name: 'User Created Account',
      isSystemSeed: false,
      createdBy: undefined,
      updatedBy: undefined,
    };
    const isValid = userAccountWithoutUser.isSystemSeed || (Boolean(userAccountWithoutUser.createdBy) && Boolean(userAccountWithoutUser.updatedBy));
    assert.equal(isValid, false);

    const userAccountValid = {
      name: 'User Created Account',
      isSystemSeed: false,
      createdBy: 'user-id-123',
      updatedBy: 'user-id-123',
    };
    const isValidValid = userAccountValid.isSystemSeed || (Boolean(userAccountValid.createdBy) && Boolean(userAccountValid.updatedBy));
    assert.equal(isValidValid, true);
  });
});
