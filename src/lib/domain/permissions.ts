/**
 * Who can do what. Shared by server guards and the navigation menu.
 */

export const ROLES = ['admin', 'office', 'scale', 'ring', 'sale'] as const;
export type Role = (typeof ROLES)[number];

export const AREAS = ['entries', 'scale', 'ring', 'sale', 'money', 'admin'] as const;
export type Area = (typeof AREAS)[number];

export const roleLabels: Record<Role, string> = {
	admin: 'Administrator',
	office: 'Fair office',
	scale: 'Scale volunteer',
	ring: 'Ring clerk',
	sale: 'Sale clerk'
};

export const roleDescriptions: Record<Role, string> = {
	admin: 'Everything, including users and fair settings.',
	office: 'Entries, weigh-ins, placings, the sale, money and reports.',
	scale: 'Only the weigh-in station.',
	ring: 'Only the ring clerk screen for placings.',
	sale: 'Only the sale clerk console and quick buyer sign-up.'
};

const grants: Record<Role, readonly Area[]> = {
	admin: AREAS,
	office: ['entries', 'scale', 'ring', 'sale', 'money'],
	scale: ['scale'],
	ring: ['ring'],
	sale: ['sale']
};

export function can(role: Role | null | undefined, area: Area): boolean {
	return role ? grants[role].includes(area) : false;
}

/** Where to send someone right after they sign in. */
export function homeFor(role: Role): string {
	switch (role) {
		case 'scale':
			return '/scale';
		case 'ring':
			return '/ring';
		case 'sale':
			return '/sale';
		default:
			return '/dashboard';
	}
}
