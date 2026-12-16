import { route } from '../router';
import { created, fail, isNonEmpty, nowIso, oid, ok, requireRole, validate } from '../core';
import { save } from '../db';
import { audit, notify } from './_lib';

function requireModule(db) {
  if (!db.settings.modules.campusServices) fail(404, 'Campus services are not enabled');
}

function feeStatus(f) {
  if (f.status === 'paid') return 'paid';
  return f.dueDate < new Date().toISOString().slice(0, 10) ? 'overdue' : 'due';
}

route('GET', '/fees/me', (ctx) => {
  const user = requireRole(ctx, 'student');
  requireModule(ctx.db);
  const items = ctx.db.fees.filter((f) => f.student === user._id).map((f) => ({ ...f, status: feeStatus(f) }));
  const outstanding = items.filter((f) => f.status !== 'paid').reduce((n, f) => n + f.amount, 0);
  const paid = items.filter((f) => f.status === 'paid').reduce((n, f) => n + f.amount, 0);
  items.sort((a, b) => (a.status === 'paid') - (b.status === 'paid') || a.dueDate.localeCompare(b.dueDate));
  return ok({ summary: { outstanding, paidThisYear: paid, currency: 'INR' }, items });
});

route('POST', '/fees/:feeId/checkout', (ctx) => {
  const user = requireRole(ctx, 'student');
  requireModule(ctx.db);
  const fee = ctx.db.fees.find((f) => f._id === ctx.params.feeId && f.student === user._id);
  if (!fee) fail(404, 'Fee not found');
  if (fee.status === 'paid') fail(409, 'This fee is already paid');
  // Production returns { checkoutUrl } for the payment gateway's hosted page.
  // Demo simulates a successful payment immediately.
  fee.status = 'paid';
  fee.paidAt = nowIso();
  fee.receiptNo = `RCPT-${new Date().getFullYear()}-${user.rollNo ?? 'X'}-${Math.floor(Math.random() * 900 + 100)}`;
  notify(ctx.db, [user._id], `Payment received: ${fee.title}`, `Receipt ${fee.receiptNo}`, '/services/fees');
  audit(ctx.db, user, 'fee.paid', `Paid ${fee.title} (₹${fee.amount.toLocaleString('en-IN')})`);
  save();
  return ok({ checkoutUrl: null, status: 'paid', receiptNo: fee.receiptNo }, 'Payment successful');
});

route('GET', '/fees/:feeId/receipt', (ctx) => {
  const user = requireRole(ctx, 'student');
  requireModule(ctx.db);
  const fee = ctx.db.fees.find((f) => f._id === ctx.params.feeId && f.student === user._id);
  if (!fee || fee.status !== 'paid') fail(404, 'Receipt not found');
  const text = `PAYMENT RECEIPT\n\nReceipt no: ${fee.receiptNo}\nStudent: ${user.fullName} (${user.rollNo})\nItem: ${fee.title}\nAmount: INR ${fee.amount}\nPaid at: ${fee.paidAt}\n\n(Demo receipt)`;
  return ok({ url: `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`, filename: `${fee.receiptNo}.txt` });
});

route('GET', '/requests/me', (ctx) => {
  const user = requireRole(ctx, 'student');
  requireModule(ctx.db);
  return ok(ctx.db.requests.filter((r) => r.student === user._id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

route('POST', '/requests', (ctx) => {
  const user = requireRole(ctx, 'student');
  requireModule(ctx.db);
  const { body } = ctx;
  validate(body, {
    type: (v) => (['bonafide', 'transcript', 'id_card', 'noc'].includes(v) ? null : 'Choose a request type'),
    purpose: isNonEmpty('Purpose', 200),
    copies: (v) => (Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 5 ? null : 'Copies must be 1–5'),
  });
  const open = ctx.db.requests.filter((r) => r.student === user._id && r.type === body.type && ['submitted', 'in_review'].includes(r.status));
  if (open.length) fail(409, 'You already have an open request of this type');
  const r = { _id: oid(), student: user._id, type: body.type, purpose: body.purpose.trim(), copies: Number(body.copies), status: 'submitted', createdAt: nowIso(), updatedAt: nowIso() };
  ctx.db.requests.push(r);
  save();
  return created(r, 'Request submitted');
});
