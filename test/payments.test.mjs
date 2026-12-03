import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toMinorUnits, paymentAction, reviewAndPay } from '../dist/esm/index.js';
const input = { requestId: 'pay_1', origin: 'https://merchant.test', kind: 'card', amountMinor: '1000', currency: 'USD', paymentReference: 'pi_server_created', merchantReference: 'merchant_1' };
test('money conversion is exact across currency precisions', () => {
  assert.equal(toMinorUnits('9007199254740993.99'), '900719925474099399');
  assert.equal(toMinorUnits('10.50'), '1050'); assert.equal(toMinorUnits('100', 0), '100'); assert.equal(toMinorUnits('1.234', 3), '1234');
  for (const value of ['1.001', '1e2', '-1', 'NaN', '01.00', 10]) assert.throws(() => toMinorUnits(value));
});
test('only approved fields reach API; no raw card fields are forwarded', () => {
  const action = paymentAction({ ...input, cardNumber: 'test-not-real', cvv: 'not-real' });
  assert.equal(action.action_type, 'card_payment'); assert.equal(action.payload.amount_minor, '1000');
  assert.equal(action.payload.cardNumber, undefined); assert.equal(action.payload.cvv, undefined);
  assert.equal(paymentAction({ ...input, kind: 'bank' }).action_type, 'bank_transfer');
  assert.throws(() => paymentAction({ ...input, amountMinor: '0' }));
});
test('review failure cannot charge a customer', async () => {
  let charged = false;
  await assert.rejects(reviewAndPay(input, async () => { throw Error('offline'); }, async () => { charged = true; }));
  assert.equal(charged, false);
});
