// IDs only. Keep the source order separate from the permutation and actual visits.
function shuffled(base, current, rng) {
  const rest = base.filter((id) => id !== current);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return base.length ? [current, ...rest] : [];
}

export function makeQueue(
  ids,
  current,
  random = false,
  title = "",
  rng = Math.random,
) {
  const base = [...new Set(ids)];
  if (!base.includes(current)) current = base[0] ?? "demo";
  return {
    base,
    current,
    random,
    title,
    custom: !!title,
    order: random ? shuffled(base, current, rng) : base,
    past: [],
    future: [],
  };
}

export function toggleShuffle(q, rng = Math.random) {
  return {
    ...q,
    random: !q.random,
    future: [],
    order: q.random ? q.base : shuffled(q.base, q.current, rng),
  };
}

export function target(q, dir, repeat, ended = false) {
  if (ended && repeat === 2) return q.current;
  const visited = (dir < 0 ? q.past : q.future).at(-1);
  if (visited != null) return visited;
  const index = q.order.indexOf(q.current) + dir;
  return (
    q.order[index] ??
    (repeat === 1 ? q.order[dir < 0 ? q.order.length - 1 : 0] : null)
  );
}

export function visit(q, current, dir = 0) {
  if (current === q.current || current == null) return q;
  if (dir < 0)
    return {
      ...q,
      current,
      past: q.past.slice(0, -1),
      future: [...q.future, q.current],
    };
  return {
    ...q,
    current,
    past: [...q.past.slice(-Math.max(500, q.order.length)), q.current],
    future: dir > 0 ? q.future.slice(0, -1) : [],
  };
}

export function editQueue(q, action, id, to) {
  if (action === "clear")
    return {
      ...makeQueue([q.current], q.current, q.random, q.title),
      custom: true,
    };
  if (action === "remove") {
    if (!q.order.includes(id) || q.order.length === 1) return q;
    const without = (xs) => xs.filter((x) => x !== id);
    const order = without(q.order);
    const current =
      id === q.current
        ? (order[q.order.indexOf(id)] ?? order.at(-1))
        : q.current;
    const past = without(q.past);
    if (current !== q.current && past.at(-1) === current) past.pop();
    return {
      ...q,
      order,
      current,
      base: without(q.base),
      past,
      future: [],
      custom: true,
    };
  }
  if (action === "next" && id === q.current) return q;
  if (action === "move" && (!q.order.includes(id) || !q.order.includes(to)))
    return q;
  function move(xs) {
    const result = xs.filter((x) => x !== id);
    const index =
      action === "next" ? result.indexOf(q.current) + 1 : xs.indexOf(to);
    if (index < 0) return xs;
    result.splice(index, 0, id);
    return result;
  }
  const order = move(q.order);
  return {
    ...q,
    order,
    base: q.random ? move(q.base) : order,
    custom: true,
    future: [],
  };
}

export function reconcile(q, ids) {
  const valid = new Set(ids);
  if (!q || ![q.order, q.base, q.past, q.future].every(Array.isArray))
    return makeQueue(ids, ids[0]);
  const keep = (xs) => xs.filter((id) => valid.has(id));
  const base = [...new Set(keep(q.base))];
  const known = new Set(base);
  const order = [...new Set(q.order.filter((id) => known.has(id)))];
  if (!base.length || order.length !== base.length)
    return makeQueue(ids, ids[0], q.random);
  if (!q.custom) {
    const added = ids.filter((id) => !known.has(id));
    base.push(...added);
    order.push(...added);
  }
  const current = known.has(q.current)
    ? q.current
    : (order[Math.max(0, q.order.indexOf(q.current))] ?? order.at(-1));
  const history = (xs) => xs.filter((id) => known.has(id));
  const past = history(q.past),
    future = history(q.future);
  while (past.at(-1) === current) past.pop();
  while (future.at(-1) === current) future.pop();
  return {
    ...q,
    current,
    base,
    order,
    past,
    future,
  };
}
