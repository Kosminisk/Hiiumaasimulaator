// The offline road extract uses metres. Route only on eligible road lines,
// using their vertices as junctions. Waterways and pedestrian paths stay out.
function buildRealRoutes(roads) {
  const weights = new Map([
    ["motorway", 1], ["trunk", 1], ["primary", 1], ["secondary", 1], ["tertiary", 1],
    ["major_road", 1], ["secondary_link", 1], ["tertiary_link", 1],
    ["residential", 1.05], ["unclassified", 1.05], ["living_street", 1.15],
    ["service", 1.2], ["track", 1.55],
  ]);
  const cells = new Map(), vertices = [], byPoint = new Map(), cellSize = 100;
  const cellKey = (x, z) => x + ":" + z;
  const along = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function vertex(x, z) {
    const key = cellKey(x, z);
    if (!byPoint.has(key)) {
      byPoint.set(key, vertices.length);
      vertices.push({point: [x, z], edges: []});
    }
    return byPoint.get(key);
  }
  for (const [kind, ...path] of roads) {
    const weight = weights.get(kind);
    if (!weight) continue;
    for (let i = 0; i + 3 < path.length; i += 2) {
      const a = vertex(path[i], path[i + 1]), b = vertex(path[i + 2], path[i + 3]);
      if (a === b) continue;
      const from = vertices[a].point, to = vertices[b].point, length = distance(from, to);
      const edge = {a, b, from, to, length, weight, kind};
      vertices[a].edges.push([b, length * weight, kind]);
      vertices[b].edges.push([a, length * weight, kind]);
      for (let x = Math.floor(Math.min(from[0], to[0]) / cellSize); x <= Math.floor(Math.max(from[0], to[0]) / cellSize); x++) {
        for (let z = Math.floor(Math.min(from[1], to[1]) / cellSize); z <= Math.floor(Math.max(from[1], to[1]) / cellSize); z++) {
          const key = cellKey(x, z);
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(edge);
        }
      }
    }
  }

  // Keep the nearest entry to each road component. A short disconnected
  // driveway may be closer than the connected street outside a building.
  const components = new Int32Array(vertices.length).fill(-1);
  for (let root = 0; root < vertices.length; root++) {
    if (components[root] >= 0) continue;
    const pending = [root];
    components[root] = root;
    while (pending.length) {
      for (const [next] of vertices[pending.pop()].edges) {
        if (components[next] >= 0) continue;
        components[next] = root;
        pending.push(next);
      }
    }
  }

  function snaps(at) {
    const radius = 150, seen = new Set(), found = [];
    for (let x = Math.floor((at[0] - radius) / cellSize); x <= Math.floor((at[0] + radius) / cellSize); x++) {
      for (let z = Math.floor((at[1] - radius) / cellSize); z <= Math.floor((at[1] + radius) / cellSize); z++) {
        for (const edge of cells.get(cellKey(x, z)) || []) {
          if (seen.has(edge)) continue;
          seen.add(edge);
          const {from, to, length} = edge;
          const t = Math.max(0, Math.min(1, ((at[0] - from[0]) * (to[0] - from[0]) +
            (at[1] - from[1]) * (to[1] - from[1])) / (length * length)));
          const point = along(from, to, t), gap = distance(at, point);
          if (gap <= radius) found.push({edge, t, point, gap});
        }
      }
    }
    found.sort((a, b) => a.gap - b.gap);
    const groups = new Map(), nearest = found[0]?.gap ?? 0;
    for (const snap of found) {
      if (snap.gap > nearest + 45) break;
      const group = components[snap.edge.a];
      if (!groups.has(group)) groups.set(group,snap);
    }
    return groups;
  }

  function find(from, to) {
    const starts = snaps(from), finishes = snaps(to);
    let first, last, gap = Infinity;
    for (const [group, a] of starts) {
      const b = finishes.get(group);
      if (!b || a.gap + b.gap >= gap) continue;
      first = a; last = b; gap = a.gap + b.gap;
    }
    if (!first || !last) return null;
    const queue = [], costs = new Float64Array(vertices.length).fill(Infinity);
    const previous = new Int32Array(vertices.length).fill(-1);
    const ends = new Map([
      [last.edge.a, last.t * last.edge.length * last.edge.weight],
      [last.edge.b, (1 - last.t) * last.edge.length * last.edge.weight],
    ]);
    let terminal = -1;
    let best = first.edge === last.edge ? Math.abs(first.t - last.t) * first.edge.length * first.edge.weight : Infinity;
    function push(id, cost) {
      const score = cost + distance(vertices[id].point, last.point);
      let i = queue.length;
      while (i > 0 && queue[(i - 1) >> 1][0] > score) {
        queue[i] = queue[(i - 1) >> 1];
        i = (i - 1) >> 1;
      }
      queue[i] = [score, id, cost];
    }
    function pop() {
      const first = queue[0], tail = queue.pop();
      if (queue.length) {
        let i = 0;
        while (i * 2 + 1 < queue.length) {
          let next = i * 2 + 1;
          if (next + 1 < queue.length && queue[next + 1][0] < queue[next][0]) next++;
          if (queue[next][0] >= tail[0]) break;
          queue[i] = queue[next];
          i = next;
        }
        queue[i] = tail;
      }
      return first;
    }
    for (const [id, fraction] of [[first.edge.a, first.t], [first.edge.b, 1 - first.t]]) {
      costs[id] = fraction * first.edge.length * first.edge.weight;
      push(id, costs[id]);
    }
    while (queue.length) {
      const [score, id, cost] = pop();
      if (score >= best) break;
      if (cost !== costs[id]) continue;
      if (ends.has(id) && cost + ends.get(id) < best) {
        best = cost + ends.get(id);
        terminal = id;
      }
      for (const [next, weight] of vertices[id].edges) {
        const price = cost + weight;
        if (price >= costs[next]) continue;
        costs[next] = price;
        previous[next] = id;
        push(next, price);
      }
    }
    if (!Number.isFinite(best)) return null;
    const path = [last.point];
    for (let id = terminal; id >= 0; id = previous[id]) path.push(vertices[id].point);
    path.push(first.point);
    path.reverse();
    const points = path.filter((point, i) => !i || distance(point, path[i - 1]) > .001);
    const cumulative = [0];
    for (let i = 1; i < points.length; i++) cumulative.push(cumulative[i - 1] + distance(points[i - 1], points[i]));
    return {points, cumulative, metres: cumulative.at(-1), approach: first.gap, arrival: last.gap};
  }
  function nearbyTraffic(at, count) {
    const radius = 350, edges = new Set(), candidates = [], picked = [];
    const through = (kind) => kind !== "track" && kind !== "service" && kind !== "living_street";
    for (let x = Math.floor((at[0]-radius)/cellSize); x <= Math.floor((at[0]+radius)/cellSize); x++) {
      for (let z = Math.floor((at[1]-radius)/cellSize); z <= Math.floor((at[1]+radius)/cellSize); z++) {
        for (const edge of cells.get(cellKey(x,z)) || []) {
          if (edges.has(edge) || !through(edge.kind)) continue;
          edges.add(edge);
          const midpoint = along(edge.from,edge.to,.5), gap = distance(midpoint,at);
          if (gap < 165 || gap > radius) continue;
          candidates.push({edge,midpoint,gap});
        }
      }
    }
    candidates.sort((a,b)=>Math.abs(a.gap-245)-Math.abs(b.gap-245));
    for (const {edge,midpoint} of candidates) {
      if (picked.some(path=>distance(path[0],midpoint)<85)) continue;
      const path = [midpoint], visited = new Set([edge.a,edge.b]);
      let current = distance(edge.to,at)<distance(edge.from,at) ? edge.b : edge.a, length = 0;
      while (length < 540) {
        const point = vertices[current].point, last = path.at(-1), step = distance(point,last);
        const u=(point[0]-last[0])/step, v=(point[1]-last[1])/step;
        path.push(point);
        length+=step;
        if(length>=540)break;
        let direction = -.38, next = -1;
        for (const [id,,kind] of vertices[current].edges) {
          if (visited.has(id) || !through(kind)) continue;
          const other=vertices[id].point, size=distance(point,other);
          const score=(u*(other[0]-point[0])+v*(other[1]-point[1]))/size;
          if(score<=direction)continue;
          direction=score;next=id;
        }
        if(next<0)break;
        current=next;
        visited.add(next);
      }
      if (length < 260 || path.length < 3) continue;
      picked.push(path);
      if (picked.length >= count) break;
    }
    return picked;
  }
  return {find,nearbyTraffic};
}
