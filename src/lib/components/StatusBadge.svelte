<script lang="ts">
	type Status =
		| 'entered'
		| 'weighed'
		| 'out_of_limits'
		| 'scratched'
		| 'disqualified'
		| 'pending'
		| 'sold'
		| 'no_sale'
		| 'confirmed'
		| 'void'
		| 'paid'
		| 'partial'
		| 'unpaid'
		| 'credit'
		| 'empty';

	let { status }: { status: Status } = $props();

	const map: Record<Status, [string, string]> = {
		entered: ['Entered', 'bg-stone-100 text-stone-700 ring-stone-200'],
		weighed: ['Made weight', 'bg-pasture-50 text-pasture-700 ring-pasture-100'],
		out_of_limits: ['Out of limits', 'bg-barn-50 text-barn-800 ring-barn-200'],
		scratched: ['Scratched', 'bg-stone-200 text-stone-600 ring-stone-300'],
		disqualified: ['Disqualified', 'bg-barn-800 text-white ring-barn-900'],
		pending: ['Pending', 'bg-hay-50 text-hay-800 ring-hay-200'],
		sold: ['Sold', 'bg-pasture-600 text-white ring-pasture-700'],
		no_sale: ['No sale', 'bg-stone-200 text-stone-700 ring-stone-300'],
		confirmed: ['Confirmed', 'bg-pasture-50 text-pasture-700 ring-pasture-100'],
		void: ['Void', 'bg-stone-100 text-stone-500 ring-stone-200 line-through'],
		paid: ['Paid', 'bg-pasture-50 text-pasture-700 ring-pasture-100'],
		partial: ['Partly paid', 'bg-hay-50 text-hay-800 ring-hay-200'],
		unpaid: ['Unpaid', 'bg-barn-50 text-barn-800 ring-barn-200'],
		credit: ['Credit', 'bg-blue-50 text-blue-800 ring-blue-200'],
		empty: ['Nothing owed', 'bg-stone-100 text-stone-500 ring-stone-200']
	};
</script>

<span class="badge {map[status][1]}">{map[status][0]}</span>
