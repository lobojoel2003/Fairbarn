/**
 * Demo data: a fictional county fair on sale day, with entries, weigh-ins, placings,
 * a sale in progress, add-ons and payments.
 *
 *   npm run db:seed            # refuses to touch a database that already has data
 *   npm run db:seed -- --reset # wipes every Fairbarn table first
 *
 * Every person and business below is made up.
 */
import { sql } from 'drizzle-orm';
import { DEFAULT_SPECIES } from '../src/lib/domain/defaults';
import { DEFAULT_LETTER_TEMPLATE } from '../src/lib/domain/letters';
import { buildSaleOrder, type SaleCandidate } from '../src/lib/domain/sale-order';
import { buyerShares, lotGrossCents } from '../src/lib/domain/settlement';
import { evaluateWeighIn } from '../src/lib/domain/weights';
import { createDb, runMigrations } from '../src/lib/server/db/client';
import * as t from '../src/lib/server/db/schema';
import { hashPassword } from '../src/lib/server/password';

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('DATABASE_URL is not set');
	process.exit(1);
}
const reset = process.argv.includes('--reset');
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'fairbarn-demo';

// Deterministic randomness so screenshots and docs stay stable.
let seed = 20260712;
const rand = () => {
	seed = (seed * 1664525 + 1013904223) % 4294967296;
	return seed / 4294967296;
};
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
const between = (lo: number, hi: number) => lo + rand() * (hi - lo);
const shuffle = <T>(xs: T[]) => {
	for (let i = xs.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[xs[i], xs[j]] = [xs[j], xs[i]];
	}
	return xs;
};

const FIRST = [
	'Avery',
	'Brooke',
	'Caleb',
	'Dakota',
	'Emma',
	'Finn',
	'Grace',
	'Hunter',
	'Ivy',
	'Jace',
	'Kaylee',
	'Logan',
	'Maddie',
	'Noah',
	'Olivia',
	'Parker',
	'Quinn',
	'Reese',
	'Sawyer',
	'Tessa',
	'Wyatt',
	'Addison',
	'Blake',
	'Cora',
	'Dylan',
	'Ella',
	'Gavin',
	'Hailey',
	'Isaac',
	'Josie',
	'Kade',
	'Lila',
	'Mason',
	'Nora',
	'Owen',
	'Piper',
	'Ryder',
	'Sadie',
	'Tucker',
	'Willa',
	'Aubrey',
	'Bennett',
	'Colt',
	'Delaney',
	'Eli',
	'Harper',
	'Jonah',
	'Kinley'
];
const LAST = [
	'Andersen',
	'Brandt',
	'Carlson',
	'Dietrich',
	'Eklund',
	'Fischer',
	'Gustafson',
	'Hartman',
	'Iverson',
	'Jorgensen',
	'Kessler',
	'Lindquist',
	'Meyer',
	'Nygaard',
	'Olsen',
	'Pedersen',
	'Quist',
	'Rasmussen',
	'Schroeder',
	'Thorson',
	'Uhlman',
	'Vogel',
	'Weber',
	'Yoder',
	'Zimmer',
	'Bauer',
	'Christensen',
	'Dahl'
];
const CLUBS: { name: string; type: '4-H' | 'FFA' }[] = [
	{ name: 'Prairie Hustlers 4-H', type: '4-H' },
	{ name: 'Clover Valley 4-H', type: '4-H' },
	{ name: 'Busy Beavers 4-H', type: '4-H' },
	{ name: 'Golden Spurs 4-H', type: '4-H' },
	{ name: 'Willow Creek FFA', type: 'FFA' },
	{ name: 'North Ridge FFA', type: 'FFA' }
];
const BREEDS: Record<string, string[]> = {
	'Market Steer': ['Angus', 'Simmental cross', 'Hereford', 'Chi-Maine', 'Shorthorn'],
	'Market Swine': ['Hampshire', 'Yorkshire', 'Duroc', 'Crossbred', 'Berkshire'],
	'Market Lamb': ['Suffolk', 'Hampshire', 'Southdown', 'Dorset', 'Crossbred'],
	'Market Goat': ['Boer', 'Boer cross', 'Kiko cross'],
	'Meat Rabbit Pen': ['New Zealand White', 'Californian'],
	'Broiler Pen': ['Cornish Cross']
};
const PRICE: Record<string, [number, number, 'per_lb' | 'per_head']> = {
	'Market Steer': [450, 850, 'per_lb'],
	'Market Swine': [900, 2400, 'per_lb'],
	'Market Lamb': [800, 1800, 'per_lb'],
	'Market Goat': [1000, 2200, 'per_lb'],
	'Meat Rabbit Pen': [25000, 95000, 'per_head'],
	'Broiler Pen': [20000, 70000, 'per_head']
};
const BUSINESSES: [string, string][] = [
	['Prairie Feed & Supply', 'Marlene Ostrander'],
	['First Farmers State Bank', 'Doug Halvorsen'],
	['Willow Creek Veterinary Clinic', 'Dr. Anita Ruiz'],
	['Hansen Implement', 'Gary Hansen'],
	['Cedar Valley Cooperative', 'Ruth Lindahl'],
	['Brookside Dairy', 'Tom Brookside'],
	['Kramer Seed Co.', 'Jill Kramer'],
	['Heartland Ag Credit', 'Pete Sorensen'],
	['Main Street Hardware', 'Lois Fenwick'],
	['Twin Silos Grain', 'Hank Dvorak'],
	['Riverbend Lockers & Meats', 'Carl Mertz'],
	['Gold Star Realty', 'Monica Avila'],
	['Lund Trucking', 'Eric Lund'],
	['Oak Hill Family Dental', 'Dr. Sam Whitcomb'],
	['Peterson Electric', 'Ray Peterson'],
	['Prairie Rose Café', 'Deb Kowalski'],
	['County Line Insurance', 'Mark Abernathy'],
	['Big Sky Propane', 'Wade Thurman'],
	['Northfield Pork Producers', 'Glen Ahlquist'],
	['Valley Vision Optometry', 'Dr. Priya Shah'],
	['Schultz Auction Service', 'Kurt Schultz'],
	['Heritage Lumber', 'Paula Engstrom'],
	['Red Barn Construction', 'Jim Kettleson'],
	['Sunrise Ag Partners', 'Teresa Molina']
];
const GRANDPARENTS = [
	'Grandma & Grandpa',
	'Aunt Linda',
	'Uncle Rick',
	'Grandma June',
	'The Nelsons',
	'Coach Becker',
	'Neighbors on 210th St',
	'Pastor Jim & Carol',
	'Grandpa Walt',
	'Aunt Shelly'
];

async function main() {
	await runMigrations(url!);
	const { db, client } = createDb(url!, { max: 1 });
	try {
		const [{ n }] = await db.select({ n: sql<number>`cast(count(*) as integer)` }).from(t.fairs);
		if (n > 0 && !reset) {
			console.error(
				'The database already has a fair. Run with --reset to wipe it and load demo data.'
			);
			process.exitCode = 1;
			return;
		}
		if (reset) {
			await db.execute(
				sql.raw(
					'TRUNCATE audit_log, sync_ops, sale_state, payments, addons, lot_buyers, lots, buyers, weigh_ins, animals, exhibitors, classes, species, fairs, sessions, users RESTART IDENTITY CASCADE'
				)
			);
		}

		const [fair] = await db
			.insert(t.fairs)
			.values({
				name: 'Willow Creek County Fair',
				year: 2026,
				location: 'Willow Creek Fairgrounds',
				saleDate: '2026-07-18',
				commissionBps: 500,
				addonCommissionBps: 300,
				maxLotsPerExhibitor: 1,
				isActive: true,
				addonsOpen: true,
				letterTemplate: DEFAULT_LETTER_TEMPLATE,
				paymentInstructions:
					'Make checks payable to Willow Creek Junior Livestock Sale and mail to PO Box 214, Willow Creek. Cards are accepted at the fair office.',
				statementNote:
					'Checks are mailed within 30 days of the sale, once buyer payments have cleared.'
			})
			.returning();

		const passwordHash = await hashPassword(DEMO_PASSWORD);
		const userRows = await db
			.insert(t.users)
			.values([
				{ email: 'admin@fairbarn.test', name: 'Pat Admin', role: 'admin', passwordHash },
				{ email: 'office@fairbarn.test', name: 'Olive Office', role: 'office', passwordHash },
				{ email: 'scale@fairbarn.test', name: 'Sam Scale', role: 'scale', passwordHash },
				{ email: 'ring@fairbarn.test', name: 'Rita Ring', role: 'ring', passwordHash },
				{ email: 'sale@fairbarn.test', name: 'Cal Clerk', role: 'sale', passwordHash }
			])
			.returning();
		const office = userRows[1];

		// Species and classes
		const speciesRows: (typeof t.species.$inferSelect)[] = [];
		const classRows: (typeof t.classes.$inferSelect)[] = [];
		for (const [i, sp] of DEFAULT_SPECIES.entries()) {
			const [row] = await db
				.insert(t.species)
				.values({
					fairId: fair.id,
					name: sp.name,
					priceBasis: sp.priceBasis,
					weightStep: sp.weightStep,
					sortOrder: i + 1
				})
				.returning();
			speciesRows.push(row);
			classRows.push(
				...(await db
					.insert(t.classes)
					.values(
						sp.classes.map((c, j) => ({
							fairId: fair.id,
							speciesId: row.id,
							sortOrder: j + 1,
							...c
						}))
					)
					.returning())
			);
		}

		// Exhibitors
		const exhibitorRows: (typeof t.exhibitors.$inferSelect)[] = [];
		const names = new Set<string>();
		for (let i = 0; exhibitorRows.length < 46; i++) {
			const first = FIRST[i % FIRST.length];
			const last = pick(LAST);
			if (names.has(first + last)) continue;
			names.add(first + last);
			const club = pick(CLUBS);
			const [row] = await db
				.insert(t.exhibitors)
				.values({
					fairId: fair.id,
					number: 101 + exhibitorRows.length,
					firstName: first,
					lastName: last,
					club: club.name,
					clubType: club.type,
					age: Math.floor(between(9, 19)),
					guardian: `${pick(['Dana', 'Chris', 'Jamie', 'Terry', 'Lee', 'Robin'])} ${last}`,
					address: `${Math.floor(between(1000, 39999))} ${pick(['County Rd', '210th St', 'Prairie Ln', 'Ridge Rd', 'Old Hwy 9'])}`,
					city: pick(['Willow Creek', 'North Ridge', 'Clover', 'Millbrook']),
					state: 'IA',
					zip: pick(['50601', '50613', '50622', '50648']),
					phone: `555-01${String(exhibitorRows.length).padStart(2, '0')}`,
					email: `${first.toLowerCase()}.${last.toLowerCase()}@example.com`
				})
				.returning();
			exhibitorRows.push(row);
		}

		// Animals and weigh-ins
		const speciesWeights = (name: string) => DEFAULT_SPECIES.find((s) => s.name === name)!.classes;
		const prefix: Record<string, string> = {
			'Market Steer': 'B',
			'Market Swine': 'S',
			'Market Lamb': 'L',
			'Market Goat': 'G',
			'Meat Rabbit Pen': 'R',
			'Broiler Pen': 'P'
		};
		const tagCounter = new Map<string, number>();
		const animalRows: (typeof t.animals.$inferSelect)[] = [];
		const weighed = new Date('2026-07-14T08:00:00-05:00');
		for (const [i, ex] of exhibitorRows.entries()) {
			const count = i % 5 === 0 ? 2 : 1;
			const taken = new Set<number>();
			for (let k = 0; k < count; k++) {
				let sp = pick(speciesRows);
				while (taken.has(sp.id)) sp = pick(speciesRows);
				taken.add(sp.id);
				const n = (tagCounter.get(sp.name) ?? 1000) + Math.floor(between(1, 30));
				tagCounter.set(sp.name, n);
				const limits = speciesWeights(sp.name);
				const lo = limits[0].minWeight!;
				const hi = limits[limits.length - 1].maxWeight!;
				// About 1 in 14 misses weight; the rest land somewhere in the classes.
				const roll = rand();
				let weight =
					roll < 0.05
						? lo - between(1, lo * 0.04)
						: roll < 0.07
							? hi + between(1, hi * 0.03)
							: between(lo, hi);
				weight = sp.weightStep < 1 ? Math.round(weight * 10) / 10 : Math.round(weight);
				const sc = classRows.filter((c) => c.speciesId === sp.id);
				const verdict = evaluateWeighIn({ weight, assignedClassId: null, speciesClasses: sc });
				const [animal] = await db
					.insert(t.animals)
					.values({
						fairId: fair.id,
						exhibitorId: ex.id,
						speciesId: sp.id,
						classId: verdict.classId,
						earTag: `${prefix[sp.name]}${n}`,
						breed: pick(BREEDS[sp.name]),
						status: verdict.inLimits ? 'weighed' : 'out_of_limits',
						weight,
						weighedAt: weighed
					})
					.returning();
				await db.insert(t.weighIns).values({
					animalId: animal.id,
					weight,
					inLimits: verdict.inLimits,
					classId: verdict.classId,
					recordedBy: userRows[2].id,
					device: 'Scale 1',
					recordedAt: weighed
				});
				animalRows.push(animal);
			}
		}

		// Placings and champions
		for (const c of classRows) {
			const inClass = shuffle(
				animalRows.filter((a) => a.classId === c.id && a.status === 'weighed')
			);
			for (const [i, a] of inClass.entries()) {
				a.placing = i + 1;
				await db
					.update(t.animals)
					.set({ placing: i + 1 })
					.where(sql`${t.animals.id} = ${a.id}`);
			}
			if (inClass.length)
				await db
					.update(t.classes)
					.set({ placingsUpdatedAt: weighed })
					.where(sql`${t.classes.id} = ${c.id}`);
		}
		for (const sp of speciesRows) {
			const winners = shuffle(animalRows.filter((a) => a.speciesId === sp.id && a.placing === 1));
			const [grand, reserve] = winners;
			if (grand) {
				grand.champion = 'grand';
				await db
					.update(t.animals)
					.set({ champion: 'grand' })
					.where(sql`${t.animals.id} = ${grand.id}`);
			}
			if (reserve) {
				reserve.champion = 'reserve';
				await db
					.update(t.animals)
					.set({ champion: 'reserve' })
					.where(sql`${t.animals.id} = ${reserve.id}`);
			}
		}

		// Sale order
		const { ordered } = buildSaleOrder(
			animalRows.map<SaleCandidate>((a) => ({
				animalId: a.id,
				exhibitorId: a.exhibitorId,
				speciesId: a.speciesId,
				classId: a.classId,
				earTag: a.earTag,
				status: a.status,
				placing: a.placing,
				champion: a.champion
			})),
			{
				speciesOrder: new Map(speciesRows.map((s) => [s.id, s.sortOrder])),
				classOrder: new Map(classRows.map((c) => [c.id, c.sortOrder])),
				maxLotsPerExhibitor: fair.maxLotsPerExhibitor
			}
		);
		const lotRows = await db
			.insert(t.lots)
			.values(
				ordered.map((c, i) => ({
					fairId: fair.id,
					animalId: c.animalId,
					lotNumber: i + 1,
					priceBasis: speciesRows.find((s) => s.id === c.speciesId)!.priceBasis
				}))
			)
			.returning();

		// Buyers
		const buyerRows = await db
			.insert(t.buyers)
			.values(
				BUSINESSES.map(([company, name], i) => ({
					fairId: fair.id,
					bidderNumber: 1 + i,
					company,
					name,
					address: `${Math.floor(between(100, 999))} ${pick(['Main St', 'Commerce Dr', 'Hwy 20', 'Elm St'])}`,
					city: pick(['Willow Creek', 'North Ridge', 'Millbrook']),
					state: 'IA',
					zip: pick(['50601', '50613', '50648']),
					email: `office@${company.toLowerCase().replace(/[^a-z]+/g, '')}.example`,
					phone: `555-02${String(i).padStart(2, '0')}`
				}))
			)
			.returning();

		// Sell about three quarters of the lots, in order.
		const soldCount = Math.round(lotRows.length * 0.74);
		const saleStart = new Date('2026-07-18T13:00:00-05:00');
		for (const [i, lot] of lotRows.slice(0, soldCount).entries()) {
			const animal = animalRows.find((a) => a.id === lot.animalId)!;
			const sp = speciesRows.find((s) => s.id === animal.speciesId)!;
			const [lo, hi, basis] = PRICE[sp.name];
			const boost = animal.champion === 'grand' ? 2.4 : animal.champion === 'reserve' ? 1.7 : 1;
			const bid =
				Math.round((between(lo, hi) * boost) / (basis === 'per_lb' ? 5 : 2500)) *
				(basis === 'per_lb' ? 5 : 2500);
			const gross = lotGrossCents(basis, bid, animal.weight);
			const group = rand() < 0.18 ? 3 : rand() < 0.2 ? 2 : 1;
			const buyers = shuffle([...buyerRows])
				.slice(0, group)
				.map((b) => b.id);
			const soldAt = new Date(saleStart.getTime() + i * 150_000);
			await db
				.update(t.lots)
				.set({
					status: 'sold',
					priceBasis: basis,
					bidCents: bid,
					saleWeight: animal.weight,
					grossCents: gross,
					soldAt
				})
				.where(sql`${t.lots.id} = ${lot.id}`);
			await db
				.insert(t.lotBuyers)
				.values(buyerShares(gross, buyers).map((s) => ({ lotId: lot.id, ...s })));
			await db.insert(t.auditLog).values({
				fairId: fair.id,
				userId: userRows[4].id,
				action: 'lot.sold',
				entity: 'lot',
				entityId: lot.id,
				detail: {
					lotNumber: lot.lotNumber,
					bidCents: bid,
					priceBasis: basis,
					grossCents: gross,
					buyers
				},
				createdAt: soldAt
			});
		}
		// One lot that did not sell.
		await db
			.update(t.lots)
			.set({ status: 'no_sale', soldAt: saleStart })
			.where(sql`${t.lots.id} = ${lotRows[soldCount].id}`);

		// Add-ons: family and neighbors, plus a few businesses.
		const contributors = await db
			.insert(t.buyers)
			.values(
				GRANDPARENTS.map((name, i) => ({
					fairId: fair.id,
					name,
					email: `supporter${i + 1}@example.com`,
					city: 'Willow Creek',
					state: 'IA',
					zip: '50613'
				}))
			)
			.returning();
		for (let i = 0; i < 52; i++) {
			const lot = pick(lotRows.slice(0, soldCount + 8));
			const fromBusiness = rand() < 0.3;
			const buyer = fromBusiness ? pick(buyerRows) : pick(contributors);
			const amount = pick([2500, 5000, 5000, 7500, 10000, 10000, 15000, 20000, 25000]);
			const online = !fromBusiness && rand() < 0.5;
			await db.insert(t.addons).values({
				fairId: fair.id,
				lotId: lot.id,
				buyerId: buyer.id,
				amountCents: amount,
				status: i >= 48 ? 'pending' : 'confirmed',
				source: online || i >= 48 ? 'online' : 'office',
				message:
					online && rand() < 0.5
						? pick([
								'So proud of you!',
								'Great job this year!',
								'Keep it up, kiddo.',
								'Love, Grandma'
							])
						: null,
				confirmedAt: i >= 48 ? null : new Date(saleStart.getTime() + i * 200_000)
			});
		}

		// Payments: some invoices settled at the sale.
		for (const b of buyerRows.slice(0, 11)) {
			const [{ owed }] = await db.execute<{ owed: number }>(sql`
				select coalesce((select sum(share_cents) from lot_buyers where buyer_id = ${b.id}), 0)::int
				     + coalesce((select sum(amount_cents) from addons where buyer_id = ${b.id} and status = 'confirmed'), 0)::int as owed`);
			if (owed > 0) {
				const partial = rand() < 0.3;
				await db.insert(t.payments).values({
					fairId: fair.id,
					buyerId: b.id,
					amountCents: partial ? Math.round(owed / 2) : owed,
					method: pick(['check', 'check', 'card', 'cash']),
					reference: `#${Math.floor(between(1000, 9999))}`,
					createdBy: office.id,
					receivedAt: new Date('2026-07-18T17:30:00-05:00')
				});
			}
		}

		// The board: next lot in the ring with a live bid.
		const current = lotRows[soldCount + 1];
		const currentAnimal = animalRows.find((a) => a.id === current.animalId)!;
		const currentSpecies = speciesRows.find((s) => s.id === currentAnimal.speciesId)!;
		await db.insert(t.saleState).values({
			fairId: fair.id,
			currentLotId: current.id,
			currentBidCents: currentSpecies.priceBasis === 'per_lb' ? 1150 : 42500,
			message: 'Thank you to all of our buyers and supporters!'
		});

		console.log(
			`Demo fair loaded: ${exhibitorRows.length} exhibitors, ${animalRows.length} animals, ${lotRows.length} lots, ${soldCount} sold.`
		);
		console.log(
			`Sign in as admin@fairbarn.test (or office@, scale@, ring@, sale@) with password "${DEMO_PASSWORD}".`
		);
	} finally {
		await client.end();
	}
}

await main();
