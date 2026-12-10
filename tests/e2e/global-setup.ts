import { resetDatabase } from './db';

export default async function globalSetup() {
	await resetDatabase();
}
