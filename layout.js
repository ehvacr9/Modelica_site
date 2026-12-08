"use strict";

const CircuitLayout = (() => {
  function groupsFor(parts, wires) {
    const byId = new Map(parts.map(part => [part.id, part]));
    const neighbors = new Map(parts.map(part => [part.id, new Set()]));
    for (const wire of wires) {
      neighbors.get(wire.from.id).add(wire.to.id);
      neighbors.get(wire.to.id).add(wire.from.id);
    }
    const rank = part => part.type === "fixedTemperature" ? 0 :
      part.type === "thermalConductor" ? 1 : part.type === "mixingVolume" ? 2 : 3;
    const compare = (a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id, "en");
    const unseen = new Set(parts.map(part => part.id)), groups = [];
    while (unseen.size) {
      const start = [...unseen].map(id => byId.get(id)).sort(compare)[0];
      const group = [], queue = [start.id];
      unseen.delete(start.id);
      for (let i = 0; i < queue.length; i++) {
        const id = queue[i];
        group.push(byId.get(id));
        const adjacent = [...neighbors.get(id)].filter(next => unseen.has(next))
          .map(next => byId.get(next)).sort(compare);
        for (const part of adjacent) if (unseen.delete(part.id)) queue.push(part.id);
      }
      groups.push(group);
    }
    return groups;
  }

  function directedEdges(parts, wires) {
    const byId = new Map(parts.map(part => [part.id, part]));
    const source = part => ["fixedTemperature", "fixedHeatFlow"].includes(part.type);
    return wires.filter(wire => byId.has(wire.from.id) && byId.has(wire.to.id)).map(wire => {
      const a = byId.get(wire.from.id), b = byId.get(wire.to.id);
      const reverse = source(b) && !source(a) || a.type === "mixingVolume" && !source(a) ||
        (!source(a) && b.type !== "mixingVolume" && wire.from.port === "p" && wire.to.port === "n");
      return reverse ? [b.id, a.id] : [a.id, b.id];
    });
  }

  function layersFor(parts, edges) {
    const next = new Map(parts.map(part => [part.id, []]));
    for (const [a, b] of edges) next.get(a).push(b);
    const indices = new Map(), low = new Map(), stack = [], active = new Set(), groups = [];
    function visit(id) {
      indices.set(id, indices.size); low.set(id, indices.get(id));
      stack.push(id); active.add(id);
      for (const neighbor of next.get(id)) {
        if (!indices.has(neighbor)) {
          visit(neighbor);
          low.set(id, Math.min(low.get(id), low.get(neighbor)));
        } else if (active.has(neighbor)) low.set(id, Math.min(low.get(id), indices.get(neighbor)));
      }
      if (low.get(id) !== indices.get(id)) return;
      const group = [];
      let member;
      do { member = stack.pop(); active.delete(member); group.push(member); } while (member !== id);
      groups.push(group);
    }
    for (const part of parts) if (!indices.has(part.id)) visit(part.id);
    const owner = new Map(groups.flatMap((group, i) => group.map(id => [id, i])));
    const incoming = groups.map(() => new Set()), outgoing = groups.map(() => new Set());
    for (const [a, b] of edges) if (owner.get(a) !== owner.get(b)) {
      outgoing[owner.get(a)].add(owner.get(b)); incoming[owner.get(b)].add(owner.get(a));
    }
    const remaining = incoming.map(set => set.size), ranks = groups.map(() => 0);
    const queue = remaining.flatMap((count, i) => count === 0 ? [i] : []);
    for (let i = 0; i < queue.length; i++) for (const child of outgoing[queue[i]]) {
      ranks[child] = Math.max(ranks[child], ranks[queue[i]] + 1);
      if (--remaining[child] === 0) queue.push(child);
    }
    const columns = Array.from({length: Math.max(...ranks) + 1}, () => []);
    for (const part of parts) columns[ranks[owner.get(part.id)]].push(part);
    return columns;
  }

  function arrange(components, wires, variant = 0) {
    const parts = components.map(part => ({...part}));
    const edges = directedEdges(parts, wires);
    const groups = groupsFor(parts.filter(part => !["medium", "waterMedium"].includes(part.type)), wires);
    let top = 0;
    for (const group of groups) {
      const ids = new Set(group.map(part => part.id));
      const groupEdges = edges.filter(([a, b]) => ids.has(a) && ids.has(b));
      const columns = layersFor(group, groupEdges);
      const ranks = new Map(columns.flatMap((column, i) => column.map(part => [part.id, i])));
      const order = new Map();
      const remember = () => columns.forEach(column => column.forEach((part, i) => order.set(part.id, i)));
      remember();
      for (let sweep = 0; sweep < 4; sweep++) {
        const forward = sweep % 2 === 0;
        const traversal = forward ? columns : [...columns].reverse();
        for (const column of traversal) {
          const center = part => {
            const neighbors = groupEdges.filter(([a, b]) => forward ?
              b === part.id && ranks.get(a) < ranks.get(b) :
              a === part.id && ranks.get(b) > ranks.get(a))
              .map(edge => order.get(edge[forward ? 0 : 1]));
            return neighbors.length ? neighbors.reduce((sum, value) => sum + value, 0) / neighbors.length : order.get(part.id);
          };
          const centers = new Map(column.map(part => [part.id, center(part)]));
          column.sort((a, b) => centers.get(a.id) - centers.get(b.id) ||
            order.get(a.id) - order.get(b.id));
          remember();
        }
      }
      columns.forEach((column, x) => column.forEach((part, y) => {
        part.x = x * (variant % 2 ? 216 : 240);
        part.y = top + y * (variant >= 2 ? 192 : 168);
        part.rotation = ["fixedTemperature", "fixedHeatFlow"].includes(part.type) ? 90 : 270;
      }));
      const byId = new Map(group.map(part => [part.id, part]));
      for (const wire of wires) {
        const source = byId.get(wire.from.id), target = byId.get(wire.to.id);
        if (!wire.branch || !source || !target || source.type !== "fixedHeatFlow") continue;
        const x = target.x - 120, y = target.y + (variant >= 2 ? 192 : 168);
        if (!group.some(part => part !== source && Math.abs(part.x - x) < 144 && Math.abs(part.y - y) < 96)) {
          source.x = x; source.y = y; source.rotation = 0;
        }
      }
      top = Math.max(...group.map(part => part.y)) + 288;
    }
    const medium = parts.find(part => part.type === "medium"), volume = parts.find(part => part.type === "mixingVolume");
    if (medium && volume) {
      medium.x = volume.x;
      medium.y = volume.y - 120;
      medium.rotation = 0;
    } else if (medium) {
      medium.x = 0; medium.y = top; medium.rotation = 0;
    }
    const waterMedium = parts.find(part => part.type === "waterMedium");
    if (waterMedium) {
      waterMedium.x = medium ? medium.x + 144 : 0;
      waterMedium.y = medium ? medium.y : top;
      waterMedium.rotation = 0;
    }
    if (parts.length) {
      const minY = Math.min(...parts.map(part => part.y));
      for (const part of parts) part.y -= minY;
    }
    return parts;
  }

  function evaluate(components, wires, preserveManual = false) {
    for (let i = 0; i < components.length; i++) {
      const a = components[i];
      if (!Number.isFinite(a.x) || !Number.isFinite(a.y)) return null;
      for (let j = 0; j < i; j++) {
        const b = components[j];
        if (Math.abs(a.x - b.x) < 120 && Math.abs(a.y - b.y) < 72) return null;
      }
    }
    const router = WireRouter.create(components, wires);
    const routes = wires.map((wire, index) => {
      if (preserveManual && wire.route && !router.validManual(index, wire.route)) return null;
      const route = router.route(index);
      return route && router.validManual(index, route) ? route : null;
    });
    if (routes.some(route => !route)) return null;
    const geometry = WireRouter.crossings(wires, routes);
    const crossings = [...geometry.bridges.values()].reduce((sum, values) => sum + values.length, 0);
    let bends = 0, shortSegments = 0, length = 0, overlap = 0;
    const segments = [];
    for (const [wire, route] of routes.entries()) {
      bends += Math.max(0, route.length - 2);
      for (let i = 1; i < route.length; i++) {
        const a = route[i - 1], b = route[i];
        const segment = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
        length += segment;
        if (segment < 2 * WireRouter.gridSize) shortSegments++;
        const horizontal = a.y === b.y, axis = horizontal ? "x" : "y";
        segments.push({wire, horizontal, line: horizontal ? a.y : a.x,
          low: Math.min(a[axis], b[axis]), high: Math.max(a[axis], b[axis])});
      }
    }
    for (let i = 0; i < segments.length; i++) for (let j = 0; j < i; j++) {
      const a = segments[i], b = segments[j];
      if (a.wire !== b.wire && a.horizontal === b.horizontal && a.line === b.line)
        overlap += Math.max(0, Math.min(a.high, b.high) - Math.max(a.low, b.low));
    }
    const byId = new Map(components.map(part => [part.id, part]));
    const backwards = directedEdges(components, wires).filter(([a, b]) => byId.get(a).x >= byId.get(b).x).length;
    const width = components.length ? Math.max(...components.map(part => part.x + 120)) - Math.min(...components.map(part => part.x)) : 0;
    const height = components.length ? Math.max(...components.map(part => part.y + 72)) - Math.min(...components.map(part => part.y)) : 0;
    return {ambiguous: geometry.ambiguous, crossings, bends, shortSegments, length, overlap,
      score: bends * 90 + shortSegments * 36 + length + backwards * 600 + width * height / 10000};
  }

  function optimize(components, originalWires) {
    const original = evaluate(components, originalWires, true);
    let best = original && {components, wires: originalWires, ...original, unchanged: true};
    const count = 4;
    for (let variant = 0; variant < count; variant++) {
      const parts = arrange(components, originalWires, variant);
      const wires = originalWires.map(wire => {
        const copy = {...wire};
        if (wire.branch) copy.branch = {...wire.branch};
        delete copy.route;
        return copy;
      });
      const volume = parts.find(part => part.type === "mixingVolume");
      const conductor = parts.find(part => part.type === "thermalConductor");
      const heatFlow = parts.find(part => part.type === "fixedHeatFlow");
      if (volume && conductor && heatFlow) {
        const parent = wires.findIndex(wire => wire.from.id === conductor.id && wire.from.port === "n" &&
          wire.to.id === volume.id && wire.to.port === "p");
        const branch = wires.find(wire => wire.from.id === heatFlow.id && wire.from.port === "p" &&
          wire.to.id === volume.id && wire.to.port === "p");
        if (parent >= 0 && branch && !branch.branch) {
          branch.branch = {parent, fraction: 0.75};
        }
      }
      for (const wire of wires) {
        const source = parts.find(part => part.id === wire.from.id && wire.from.port === "p" &&
          part.type !== "thermalConductor");
        if (!source || !wire.branch) continue;
        const parent = WireRouter.create(parts, wires).route(wire.branch.parent);
        if (!parent) continue;
        const port = WireRouter.port(source, "p");
        const nearest = WireRouter.nearest(parent, port);
        if (!nearest) continue;
        const x = source.x + WireRouter.snap(nearest.x - port.x);
        const y = source.y + WireRouter.snap(nearest.y - port.y);
        if (!parts.some(part => part !== source && Math.abs(part.x - x) < 120 &&
            Math.abs(part.y - y) < 72)) {
          source.x = x; source.y = y;
        }
        wire.branch.fraction = Math.max(0.000001, Math.min(0.999999, nearest.fraction));
      }
      const quality = evaluate(parts, wires);
      if (!quality) continue;
      if (original && ((!original.ambiguous && quality.ambiguous) ||
          quality.crossings > original.crossings)) continue;
      if (!best || Number(quality.ambiguous) < Number(best.ambiguous) ||
          (quality.ambiguous === best.ambiguous &&
            (quality.crossings < best.crossings ||
             (quality.crossings === best.crossings &&
               (quality.overlap < best.overlap ||
                (quality.overlap === best.overlap && quality.score < best.score))))))
        best = {components: parts, wires, ...quality, unchanged: false};
    }
    return best;
  }
  return {arrange, optimize};
})();
