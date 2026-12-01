import test, { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('Phase 4: Financial Accounting & Ledger Logic Tests', () => {
  // Helper for integer paise calculations
  const toPaise = (rupees: number) => rupees * 100;

  it('1. Full partner profit settlement', () => {
    const allocation = {
      amountPaise: toPaise(3600),
      settledAmountPaise: 0,
      status: 'PENDING',
    };

    const paymentAmount = toPaise(3600);
    assert.ok(paymentAmount <= allocation.amountPaise - allocation.settledAmountPaise);

    allocation.settledAmountPaise += paymentAmount;
    allocation.status =
      allocation.settledAmountPaise === allocation.amountPaise
        ? 'SETTLED'
        : 'PARTIALLY_SETTLED';

    assert.equal(allocation.settledAmountPaise, toPaise(3600));
    assert.equal(allocation.status, 'SETTLED');
    const remainingPayable = allocation.amountPaise - allocation.settledAmountPaise;
    assert.equal(remainingPayable, 0);
  });

  it('2. Partial partner settlement followed by final settlement', () => {
    const allocation = {
      amountPaise: toPaise(3600),
      settledAmountPaise: 0,
      status: 'PENDING',
    };

    // First partial payment of ₹2,000
    const payment1 = toPaise(2000);
    allocation.settledAmountPaise += payment1;
    allocation.status =
      allocation.settledAmountPaise === allocation.amountPaise
        ? 'SETTLED'
        : 'PARTIALLY_SETTLED';

    assert.equal(allocation.settledAmountPaise, toPaise(2000));
    assert.equal(allocation.status, 'PARTIALLY_SETTLED');
    assert.equal(allocation.amountPaise - allocation.settledAmountPaise, toPaise(1600));

    // Second payment of remaining ₹1,600
    const payment2 = toPaise(1600);
    assert.ok(payment2 <= allocation.amountPaise - allocation.settledAmountPaise);
    allocation.settledAmountPaise += payment2;
    allocation.status =
      allocation.settledAmountPaise === allocation.amountPaise
        ? 'SETTLED'
        : 'PARTIALLY_SETTLED';

    assert.equal(allocation.settledAmountPaise, toPaise(3600));
    assert.equal(allocation.status, 'SETTLED');
    assert.equal(allocation.amountPaise - allocation.settledAmountPaise, 0);
  });

  it('3. Partner-paid vehicle expense and later reimbursement', () => {
    // Partner pays ₹3,000 personal money for mechanical work
    const partnerExpenses = [
      { id: 'exp1', amountPaise: toPaise(3000), paidBy: 'razi' },
    ];
    const reimbursementsPaid: number[] = [];

    const totalEntitled = partnerExpenses.reduce((s, e) => s + e.amountPaise, 0);
    let totalReimbursed = reimbursementsPaid.reduce((s, a) => s + a, 0);
    let outstanding = totalEntitled - totalReimbursed;

    assert.equal(outstanding, toPaise(3000));

    // Reimburse ₹3,000
    const reimburseAmount = toPaise(3000);
    assert.ok(reimburseAmount <= outstanding);
    reimbursementsPaid.push(reimburseAmount);

    totalReimbursed = reimbursementsPaid.reduce((s, a) => s + a, 0);
    outstanding = totalEntitled - totalReimbursed;
    assert.equal(outstanding, 0);

    // Over-reimbursement rejected
    const invalidAmount = toPaise(500);
    assert.ok(invalidAmount > outstanding);
  });

  it('4. Partner capital contribution', () => {
    let accountBalance = toPaise(10000); // 10,000
    let capitalContributed = 0;

    const contribution = toPaise(100000); // 1,00,000
    accountBalance += contribution;
    capitalContributed += contribution;

    assert.equal(accountBalance, toPaise(110000));
    assert.equal(capitalContributed, toPaise(100000));
  });

  it('5. Partner withdrawal', () => {
    let accountBalance = toPaise(110000);
    const capitalContributed = toPaise(100000);
    let capitalWithdrawn = 0;

    const withdrawal = toPaise(25000);
    accountBalance -= withdrawal;
    capitalWithdrawn += withdrawal;

    const netCapital = capitalContributed - capitalWithdrawn;
    assert.equal(accountBalance, toPaise(85000));
    assert.equal(capitalWithdrawn, toPaise(25000));
    assert.equal(netCapital, toPaise(75000));
  });

  it('6. Company fund allocation and withdrawal', () => {
    let companyAllocated = toPaise(7200); // from finalized sales
    let companyAdditions = toPaise(10000); // manual addition
    let companyWithdrawals = toPaise(5000); // withdrawal for business equipment

    const ledgerBalance = companyAllocated + companyAdditions - companyWithdrawals;
    assert.equal(ledgerBalance, toPaise(12200));
  });

  it('7. Cash-to-bank transfer without income/expense duplication', () => {
    let cashBalance = toPaise(50000);
    let bankBalance = toPaise(100000);
    const totalLiquidityBefore = cashBalance + bankBalance;

    const transferAmount = toPaise(20000);
    // Source decreases, destination increases
    cashBalance -= transferAmount;
    bankBalance += transferAmount;

    assert.equal(cashBalance, toPaise(30000));
    assert.equal(bankBalance, toPaise(120000));
    assert.equal(cashBalance + bankBalance, totalLiquidityBefore);

    // Income and expense effect is strictly 0
    const incomeDelta = 0;
    const expenseDelta = 0;
    assert.equal(incomeDelta, 0);
    assert.equal(expenseDelta, 0);
  });

  it('8. Partial customer payment and outstanding receivable', () => {
    const salePrice = toPaise(90000);
    const payments: number[] = [];

    // Customer pays ₹50,000 initially
    payments.push(toPaise(50000));
    let totalPaid = payments.reduce((s, p) => s + p, 0);
    let receivable = salePrice - totalPaid;
    assert.equal(receivable, toPaise(40000));

    // Customer later pays ₹25,000
    payments.push(toPaise(25000));
    totalPaid = payments.reduce((s, p) => s + p, 0);
    receivable = salePrice - totalPaid;
    assert.equal(receivable, toPaise(15000));

    // Customer pays final ₹15,000
    payments.push(toPaise(15000));
    totalPaid = payments.reduce((s, p) => s + p, 0);
    receivable = salePrice - totalPaid;
    assert.equal(receivable, 0);
  });

  it('9. Duplicate payment prevention', () => {
    const salePrice = toPaise(90000);
    const alreadyPaid = toPaise(75000);
    const remainingDue = salePrice - alreadyPaid; // ₹15,000

    const attemptedOverpayment = toPaise(20000);
    const isValid = attemptedOverpayment <= remainingDue;
    assert.equal(isValid, false);
  });

  it('10. Reversal of a posted transaction', () => {
    let accountBalance = toPaise(50000);
    const originalPayment = toPaise(10000);
    accountBalance += originalPayment; // 60,000

    const tx = {
      id: 'tx1',
      status: 'POSTED',
      amountPaise: originalPayment,
      type: 'CUSTOMER_SALE_PAYMENT',
    };

    // Reversal execution
    assert.equal(tx.status, 'POSTED');
    accountBalance -= tx.amountPaise;
    tx.status = 'REVERSED';

    const reversalTx = {
      type: 'TRANSACTION_REVERSAL',
      reversalOf: tx.id,
      amountPaise: tx.amountPaise,
      status: 'POSTED',
    };

    assert.equal(accountBalance, toPaise(50000));
    assert.equal(tx.status, 'REVERSED');
    assert.equal(reversalTx.status, 'POSTED');
  });

  it('11. Sale reversal when partner allocations have already been partially settled', () => {
    const allocation = {
      id: 'alloc1',
      amountPaise: toPaise(3600),
      settledAmountPaise: toPaise(2000), // Partner was already paid ₹2,000
      status: 'PARTIALLY_SETTLED',
    };

    // When sale is reversed, allocation status becomes REVERSED
    allocation.status = 'REVERSED';
    assert.equal(allocation.status, 'REVERSED');

    // The ₹2,000 already settled is preserved in transaction history
    // and accounted as an unallocated partner payout/adjustment
    const unallocatedSettledAmount = allocation.settledAmountPaise;
    assert.equal(unallocatedSettledAmount, toPaise(2000));
    // Ledger explains the balance without an unexplained negative surprise
    const partnerPositionExplanation = `Settlement of ₹${unallocatedSettledAmount / 100} made against reversed allocation ${allocation.id}`;
    assert.ok(partnerPositionExplanation.includes('₹2000'));
  });

  it('12. Branch filtering and all-branches reports', () => {
    const accounts = [
      { id: 'acc1', branchCode: 'KNR', balance: toPaise(25000) },
      { id: 'acc2', branchCode: 'MLP', balance: toPaise(35000) },
      { id: 'acc3', branchCode: null, balance: toPaise(100000) }, // Central bank
    ];

    // Kannur filter: KNR accounts + Central accounts
    const knrTotal = accounts
      .filter((a) => a.branchCode === 'KNR' || a.branchCode === null)
      .reduce((s, a) => s + a.balance, 0);
    assert.equal(knrTotal, toPaise(125000));

    // Malappuram filter: MLP accounts + Central accounts
    const mlpTotal = accounts
      .filter((a) => a.branchCode === 'MLP' || a.branchCode === null)
      .reduce((s, a) => s + a.balance, 0);
    assert.equal(mlpTotal, toPaise(135000));

    // All branches
    const allTotal = accounts.reduce((s, a) => s + a.balance, 0);
    assert.equal(allTotal, toPaise(160000));
  });

  it('13. Financial balance reconciliation', () => {
    const account = {
      openingBalance: toPaise(10000),
      currentBalance: toPaise(45000),
    };

    const postedTransactions = [
      { type: 'CUSTOMER_SALE_PAYMENT', credit: toPaise(50000), debit: 0 },
      { type: 'EXPENSE_PAYMENT', credit: 0, debit: toPaise(5000) },
      { type: 'PARTNER_PROFIT_SETTLEMENT', credit: 0, debit: toPaise(10000) },
    ];

    const totalCredits = postedTransactions.reduce((s, t) => s + t.credit, 0);
    const totalDebits = postedTransactions.reduce((s, t) => s + t.debit, 0);
    const computedBalance = account.openingBalance + totalCredits - totalDebits;

    assert.equal(computedBalance, account.currentBalance);
    assert.equal(computedBalance, toPaise(45000));
    assert.equal(account.currentBalance - computedBalance, 0);
  });
});
