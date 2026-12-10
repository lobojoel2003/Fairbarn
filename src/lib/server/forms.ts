/** Small helpers for reading FormData in form actions. */

export function text(fd: FormData, key: string): string {
	const v = fd.get(key);
	return typeof v === 'string' ? v.trim() : '';
}

/** A raw (untrimmed) string field such as a password. */
export function secret(fd: FormData, key: string): string {
	const v = fd.get(key);
	return typeof v === 'string' ? v : '';
}

export function optText(fd: FormData, key: string, max = 500): string | null {
	const v = text(fd, key);
	return v === '' ? null : v.slice(0, max);
}

export function int(fd: FormData, key: string): number | null {
	const v = text(fd, key);
	if (!/^-?\d+$/.test(v)) return null;
	const n = Number(v);
	return Number.isSafeInteger(n) ? n : null;
}

export function num(fd: FormData, key: string): number | null {
	const v = text(fd, key).replace(/,/g, '');
	if (v === '' || !/^-?\d*\.?\d+$/.test(v)) return null;
	const n = Number(v);
	return Number.isFinite(n) ? n : null;
}

export function bool(fd: FormData, key: string): boolean {
	const v = fd.get(key);
	return v === 'on' || v === 'true' || v === '1';
}

export function ints(fd: FormData, key: string): number[] {
	return fd
		.getAll(key)
		.map((v) => (typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : null))
		.filter((n): n is number => n !== null);
}

/** Postgres unique-violation check, for friendly "already exists" messages. */
export function isUniqueViolation(err: unknown): boolean {
	const e = err as { code?: string; cause?: { code?: string } } | null;
	return e?.code === '23505' || e?.cause?.code === '23505';
}

export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
