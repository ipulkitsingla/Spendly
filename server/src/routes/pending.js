import { Router } from 'express';
import PendingTransaction from '../models/PendingTransaction.js';
import Transaction from '../models/Transaction.js';
import Account from '../models/Account.js';
import { authRequired } from '../middleware/auth.js';
import { recalculateAllBalances, NegativeBalanceError, negativeBalanceMessage } from '../services/recalculateBalances.js';

const router = Router();
router.use(authRequired);

router.get('/', async (req, res) => {
  try {
    const { status } = req.query;
    const q = { userId: req.userId };
    if (status === 'pending' || status === 'settled') q.status = status;
    const items = await PendingTransaction.find(q).sort({ date: -1 }).lean();
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load pending transactions' });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const doc = await PendingTransaction.findOne({ _id: req.params.id, userId: req.userId });
    if (!doc) {
      return res.status(404).json({ message: 'Pending transaction not found' });
    }
    if (doc.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending debts can be edited' });
    }
    const { personName, amount, category, date, note } = req.body;
    if (personName != null) {
      const n = String(personName).trim();
      if (!n) return res.status(400).json({ message: 'Person name is required' });
      doc.personName = n;
    }
    if (amount != null) {
      const num = Number(amount);
      if (Number.isNaN(num) || num < 0) {
        return res.status(400).json({ message: 'Invalid amount' });
      }
      doc.amount = num;
    }
    if (category != null) {
      const c = String(category).trim();
      if (!c) return res.status(400).json({ message: 'Category is required' });
      doc.category = c;
    }
    if (date != null) {
      const d = new Date(date);
      if (Number.isNaN(d.getTime())) {
        return res.status(400).json({ message: 'Invalid date' });
      }
      doc.date = d;
    }
    if (note != null) doc.note = String(note);
    await doc.save();
    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update pending transaction' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const doc = await PendingTransaction.findOne({ _id: req.params.id, userId: req.userId });
    if (!doc) {
      return res.status(404).json({ message: 'Pending transaction not found' });
    }
    if (doc.status === 'settled') {
      return res.status(400).json({ message: 'Cannot delete a settled record' });
    }
    await PendingTransaction.deleteOne({ _id: doc._id });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete pending transaction' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { personName, amount, category, date, note = '' } = req.body;
    const numAmount = Number(amount);
    if (!personName?.trim() || !category || !date || Number.isNaN(numAmount) || numAmount < 0) {
      return res.status(400).json({ message: 'Invalid pending transaction' });
    }
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) {
      return res.status(400).json({ message: 'Invalid date' });
    }
    const doc = await PendingTransaction.create({
      userId: req.userId,
      personName: personName.trim(),
      amount: numAmount,
      category,
      date: d,
      note,
      status: 'pending',
    });
    res.status(201).json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to create pending transaction' });
  }
});

/** Settle: money you lent is repaid → record income to chosen account */
router.post('/:id/settle', async (req, res) => {
  try {
    const { accountId } = req.body;
    if (!accountId) {
      return res.status(400).json({ message: 'accountId is required to receive repayment' });
    }
    const pending = await PendingTransaction.findOne({
      _id: req.params.id,
      userId: req.userId,
      status: 'pending',
    });
    if (!pending) {
      return res.status(404).json({ message: 'Pending transaction not found or already settled' });
    }
    const account = await Account.findOne({ _id: accountId, userId: req.userId });
    if (!account) {
      return res.status(404).json({ message: 'Account not found' });
    }
    const tx = await Transaction.create({
      userId: req.userId,
      type: 'income',
      amount: pending.amount,
      category: pending.category || 'Debt',
      accountId: account._id,
      accountName: account.name,
      accountType: account.type,
      date: new Date(),
      note: pending.note
        ? `Repayment from ${pending.personName}: ${pending.note}`
        : `Repayment from ${pending.personName}`,
      balanceAfterTransaction: 0,
      balanceAccountId: account._id,
    });
    try {
      await recalculateAllBalances(req.userId);
    } catch (e) {
      await Transaction.deleteOne({ _id: tx._id });
      if (e instanceof NegativeBalanceError) {
        return res.status(400).json({ message: negativeBalanceMessage(e) });
      }
      throw e;
    }
    pending.status = 'settled';
    pending.settledTransactionId = tx._id;
    await pending.save();
    res.json({ pending, transaction: tx });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to settle pending transaction' });
  }
});

/** Partial settle: record part income and keep remainder pending */
router.post('/:id/settle-partial', async (req, res) => {
  try {
    const { accountId, amount } = req.body;
    const numAmount = Number(amount);
    if (!accountId) {
      return res.status(400).json({ message: 'accountId is required to receive repayment' });
    }
    if (Number.isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ message: 'amount must be greater than 0' });
    }

    const pending = await PendingTransaction.findOne({
      _id: req.params.id,
      userId: req.userId,
      status: 'pending',
    });
    if (!pending) {
      return res.status(404).json({ message: 'Pending transaction not found or already settled' });
    }
    if (numAmount > pending.amount) {
      return res.status(400).json({ message: 'amount cannot exceed pending balance' });
    }

    const account = await Account.findOne({ _id: accountId, userId: req.userId });
    if (!account) {
      return res.status(404).json({ message: 'Account not found' });
    }

    const tx = await Transaction.create({
      userId: req.userId,
      type: 'income',
      amount: numAmount,
      category: pending.category || 'Debt',
      accountId: account._id,
      accountName: account.name,
      accountType: account.type,
      date: new Date(),
      note: pending.note
        ? `Partial repayment from ${pending.personName}: ${pending.note}`
        : `Partial repayment from ${pending.personName}`,
      balanceAfterTransaction: 0,
      balanceAccountId: account._id,
    });

    try {
      await recalculateAllBalances(req.userId);
    } catch (e) {
      await Transaction.deleteOne({ _id: tx._id });
      if (e instanceof NegativeBalanceError) {
        return res.status(400).json({ message: negativeBalanceMessage(e) });
      }
      throw e;
    }

    const remaining = Number(pending.amount) - numAmount;
    if (remaining <= 0) {
      pending.amount = 0;
      pending.status = 'settled';
      pending.settledTransactionId = tx._id;
    } else {
      pending.amount = remaining;
    }
    await pending.save();

    res.json({ pending, transaction: tx, partial: remaining > 0, remainingAmount: Math.max(0, remaining) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to partially settle pending transaction' });
  }
});

/** Settle full or partial repayment across all pending debts for a person */
router.post('/settle-group', async (req, res) => {
  try {
    const { personName, accountId, amount, mode } = req.body;
    const normalizedTarget = String(personName || '').trim().toLowerCase();
    if (!normalizedTarget) {
      return res.status(400).json({ message: 'personName is required' });
    }
    if (!accountId) {
      return res.status(400).json({ message: 'accountId is required to receive repayment' });
    }

    const account = await Account.findOne({ _id: accountId, userId: req.userId });
    if (!account) {
      return res.status(404).json({ message: 'Account not found' });
    }

    const allPending = await PendingTransaction.find({
      userId: req.userId,
      status: 'pending',
    }).sort({ date: 1, _id: 1 });

    const groupItems = allPending.filter(
      (item) => String(item.personName || '').trim().toLowerCase() === normalizedTarget
    );
    if (!groupItems.length) {
      return res.status(404).json({ message: 'No pending debts found for this person' });
    }

    const totalPending = groupItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const settleAmount = mode === 'full' ? totalPending : Number(amount);
    if (Number.isNaN(settleAmount) || settleAmount <= 0) {
      return res.status(400).json({ message: 'Repayment amount must be greater than 0' });
    }
    if (settleAmount > totalPending + 1e-6) {
      return res.status(400).json({ message: 'Amount cannot exceed total pending balance for this person' });
    }

    const isPartial = settleAmount < totalPending - 1e-6;
    const displayPerson = groupItems[0].personName;
    const tx = await Transaction.create({
      userId: req.userId,
      type: 'income',
      amount: Math.min(settleAmount, totalPending),
      category: groupItems[0].category || 'Debt',
      accountId: account._id,
      accountName: account.name,
      accountType: account.type,
      date: new Date(),
      note: isPartial ? `Partial repayment from ${displayPerson}` : `Repayment from ${displayPerson}`,
      balanceAfterTransaction: 0,
      balanceAccountId: account._id,
    });

    try {
      await recalculateAllBalances(req.userId);
    } catch (e) {
      await Transaction.deleteOne({ _id: tx._id });
      if (e instanceof NegativeBalanceError) {
        return res.status(400).json({ message: negativeBalanceMessage(e) });
      }
      throw e;
    }

    let remainingToApply = settleAmount;
    const updatedItems = [];
    for (const item of groupItems) {
      if (remainingToApply <= 1e-6) break;
      const itemAmt = Number(item.amount) || 0;
      if (itemAmt <= remainingToApply + 1e-6) {
        remainingToApply -= itemAmt;
        item.status = 'settled';
        item.settledTransactionId = tx._id;
        await item.save();
        updatedItems.push(item);
      } else {
        item.amount = Number((itemAmt - remainingToApply).toFixed(2));
        remainingToApply = 0;
        await item.save();
        updatedItems.push(item);
      }
    }

    const remainingGroupAmount = Math.max(0, Number((totalPending - settleAmount).toFixed(2)));
    res.json({
      transaction: tx,
      updatedItems,
      partial: isPartial,
      remainingGroupAmount,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to settle person debt' });
  }
});

export default router;
