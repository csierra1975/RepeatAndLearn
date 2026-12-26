/** The same things in another order, different from the first one when there is another. */
export function shuffled<T>(list: readonly T[], random = Math.random): T[] {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j]!, mixed[i]!];
  }
  if (mixed.length > 1 && mixed.every((one, i) => one === list[i])) mixed.push(mixed.shift()!);
  return mixed;
}
