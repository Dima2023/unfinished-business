// Graveyard statistics. Pure.
const DAY = 86_400_000;

export function graveyardStats(list) {
  let rested = 0;
  let exorcised = 0;
  let open = 0;
  let restDays = 0;
  for (const i of list) {
    if (i.status === 'rested') {
      rested += 1;
      restDays += Math.max(0, i.resolvedAt - i.createdAt) / DAY;
    } else if (i.status === 'exorcised') exorcised += 1;
    else open += 1;
  }
  return { open, rested, exorcised, resolved: rested + exorcised, avgDaysToRest: rested ? restDays / rested : null };
}

/** Most recently resolved first. */
export function graveyardOrder(list) {
  return list.filter((i) => i.status !== 'open').sort((a, b) => b.resolvedAt - a.resolvedAt || (a.id < b.id ? -1 : 1));
}
