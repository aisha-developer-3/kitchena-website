import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_ADMIN_EMAIL,
  hashCustomerPassword,
  hashSessionToken,
  isAuthorizedAdminEmail,
  isTrustedMutationOrigin,
  parseCookieHeader,
  signAdminToken,
  signOrderAccessToken,
  verifyAdminCredentials,
  verifyAdminToken,
  verifyCustomerPassword,
  verifyOrderAccessToken,
  verifyPersistedAdminSession,
} from './serverAuth.ts';

test('verifyAdminCredentials allows only authorized admin email and password', () => {
  const valid = verifyAdminCredentials('umeranwer6890@gmail.com', 'umeranwer1127', {});
  assert.equal(valid.ok, true);
  assert.equal(valid.email, DEFAULT_ADMIN_EMAIL);

  const validUpper = verifyAdminCredentials('  UmerAnwer6890@GMAIL.com ', 'umeranwer1127', {});
  assert.equal(validUpper.ok, true);

  const otherGmail = verifyAdminCredentials('ibrahimmalik20060@gmail.com', 'umeranwer1127', {});
  assert.equal(otherGmail.ok, false);

  const arbitraryGmail = verifyAdminCredentials('random@gmail.com', 'umeranwer1127', {});
  assert.equal(arbitraryGmail.ok, false);

  const wrongPass = verifyAdminCredentials('umeranwer6890@gmail.com', 'wrong-password', {});
  assert.equal(wrongPass.ok, false);

  const emptyPass = verifyAdminCredentials('umeranwer6890@gmail.com', '', {});
  assert.equal(emptyPass.ok, false);

  const customCred = hashCustomerPassword('updatedAdminPass99');
  assert.equal(verifyAdminCredentials('umeranwer6890@gmail.com', 'updatedAdminPass99', {}, customCred).ok, true);
  assert.equal(verifyAdminCredentials('umeranwer6890@gmail.com', 'umeranwer1127', {}, customCred).ok, false);
});

test('signAdminToken and verifyAdminToken enforce email and signature', () => {
  const secret = 'test-session-secret-123';
  const token = signAdminToken('umeranwer6890@gmail.com', secret, 60_000);

  const verified = verifyAdminToken(token, secret, 'umeranwer6890@gmail.com');
  assert.equal(verified.valid, true);
  assert.equal(verified.payload?.email, 'umeranwer6890@gmail.com');

  const wrongEmail = verifyAdminToken(token, secret, 'someoneelse@gmail.com');
  assert.equal(wrongEmail.valid, false);

  const tampered = verifyAdminToken(`${token}x`, secret, 'umeranwer6890@gmail.com');
  assert.equal(tampered.valid, false);

  const expiredToken = signAdminToken('umeranwer6890@gmail.com', secret, -1000);
  const expiredCheck = verifyAdminToken(expiredToken, secret, 'umeranwer6890@gmail.com');
  assert.equal(expiredCheck.valid, false);
});

test('order access token binds strictly to orderId', () => {
  const secret = 'test-order-secret';
  const tok = signOrderAccessToken('ord-123', secret);
  assert.equal(verifyOrderAccessToken('ord-123', tok, secret), true);
  assert.equal(verifyOrderAccessToken('ord-999', tok, secret), false);
});

test('isAuthorizedAdminEmail, customer password hashing, cookie parsing, and CSRF checks work cleanly', () => {
  assert.equal(isAuthorizedAdminEmail('umeranwer6890@gmail.com', {}), true);
  assert.equal(isAuthorizedAdminEmail('ibrahimmalik20060@gmail.com', {}), false);

  const {salt, hashHex} = hashCustomerPassword('customerPass99');
  assert.equal(verifyCustomerPassword('customerPass99', salt, hashHex), true);
  assert.equal(verifyCustomerPassword('wrongPass', salt, hashHex), false);

  const cookies = parseCookieHeader('foo=bar; kitchena_admin_session=abc.123');
  assert.equal(cookies.kitchena_admin_session, 'abc.123');

  assert.equal(isTrustedMutationOrigin({origin: 'https://example.com', host: 'example.com'}), true);
  assert.equal(isTrustedMutationOrigin({origin: 'https://evil.com', host: 'example.com'}), false);
  assert.equal(isTrustedMutationOrigin({xRequestedWith: 'KitchenaAdmin'}), true);
});

test('verifyPersistedAdminSession validates hashed sessions across restarts and enforces expiry/email', () => {
  const token = signAdminToken(DEFAULT_ADMIN_EMAIL, 'old-instance-secret', 60_000);
  const hash = hashSessionToken(token);
  assert.notEqual(hash, token);

  const sessions = [{tokenHash: hash, email: DEFAULT_ADMIN_EMAIL, exp: Date.now() + 60_000}];
  const valid = verifyPersistedAdminSession(token, sessions, DEFAULT_ADMIN_EMAIL);
  assert.equal(valid.valid, true);
  assert.equal(valid.email, DEFAULT_ADMIN_EMAIL);

  const wrongEmail = verifyPersistedAdminSession(token, sessions, 'other@gmail.com');
  assert.equal(wrongEmail.valid, false);

  const wrongToken = verifyPersistedAdminSession(`${token}-tampered`, sessions, DEFAULT_ADMIN_EMAIL);
  assert.equal(wrongToken.valid, false);

  const expired = verifyPersistedAdminSession(
    token,
    [{tokenHash: hash, email: DEFAULT_ADMIN_EMAIL, exp: Date.now() - 1000}],
    DEFAULT_ADMIN_EMAIL
  );
  assert.equal(expired.valid, false);
});
