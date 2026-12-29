const test = require('node:test');
const assert = require('node:assert/strict');
const { Connection } = require('@solana/web3.js');
delete process.env.PULSEKIT_PAYMENT_VERIFICATION_SERVICE;
const { verifyPayment } = require('../payment_verify');

test('settlement checks the completed transfer against the quoted amount and addresses offline', async t => {
  const keys = ['payer', 'merchant'];
  const transfer = {
    meta: { err: null, preBalances: [2e9, 0], postBalances: [999995000, 1e9] },
    transaction: { message: {
      getAccountKeys: () => ({length: keys.length, get: i => ({toBase58: () => keys[i]})}),
      isAccountSigner: i => i === 0
    } }
  };
  const rpc = t.mock.method(Connection.prototype, 'getTransaction', async () => transfer);
  const check = (amount=1, from='payer', to='merchant') =>
    verifyPayment('fixture', from, to, amount, 'http://127.0.0.1:1');
  assert.equal((await check()).valid, true);
  assert.equal((await check(2)).valid, false);
  assert.equal((await check(1, 'other')).valid, false);
  assert.equal((await check(1, 'payer', 'other')).valid, false);
  transfer.meta.err = 'failed';
  assert.equal((await check()).valid, false);
  assert.equal(rpc.mock.callCount(), 5);
});
