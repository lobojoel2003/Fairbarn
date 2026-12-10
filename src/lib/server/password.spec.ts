import { describe, expect, it } from 'vitest';
import { hashPassword, passwordProblem, verifyPassword } from './password';

describe('password hashing', () => {
	it('verifies the right password and rejects the wrong one', async () => {
		const hash = await hashPassword('correct horse battery');
		expect(hash.startsWith('scrypt$16384$8$1$')).toBe(true);
		expect(await verifyPassword('correct horse battery', hash)).toBe(true);
		expect(await verifyPassword('correct horse batterY', hash)).toBe(false);
	});
	it('salts every hash', async () => {
		expect(await hashPassword('same password')).not.toBe(await hashPassword('same password'));
	});
	it('rejects malformed stored hashes', async () => {
		expect(await verifyPassword('x', 'bcrypt$whatever')).toBe(false);
		expect(await verifyPassword('x', '')).toBe(false);
	});
	it('requires a reasonable length', () => {
		expect(passwordProblem('short')).toMatch(/10 characters/);
		expect(passwordProblem('long enough pw')).toBeNull();
	});
});
