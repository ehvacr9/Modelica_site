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
    const source = part => ["fixedTemperature", "fixedHeatFlow", "realConstant", "weatherReader",
      "outside", "waterSource"].includes(part.type);
    const direction = (part, port) => {
      if (part.type === "weatherReader" && port === "p") return "output";
      if (part.type === "weatherBus") return port === "p" ? "input" : "output";
      if (part.type === "outside" && port === "signal") return "input";
      return CircuitEngine.connectorDirection(part.type, port);
    };
    return wires.filter(wire => byId.has(wire.from.id) && byId.has(wire.to.id)).map(wire => {
      const a = byId.get(wire.from.id), b = byId.get(wire.to.id);
      const aDirection = direction(a, wire.from.port), bDirection = direction(b, wire.to.port);
      const reverse = aDirection === "input" || bDirection === "output" ? true :
        aDirection === "output" || bDirection === "input" ? false :
        source(b) && !source(a) || a.type === "mixingVolume" && !source(a) ||
        (!source(a) && b.type !== "mixingVolume" && wire.from.port === "p" && wire.to.port === "n");
      return reverse ? [b.id, a.id] : [a.id, b.id];
    });
  }

  function metricsFor(parts, sizes = {}) {
    const width = parts.length ? parts.reduce((sum, part) => sum + (sizes[part.id]?.width || 120), 0) / parts.length : 120;
    const height = parts.length ? parts.reduce((sum, part) => sum + (sizes[part.id]?.height || 72), 0) / parts.length : 72;
    const unit = Math.min(width, height), grid = WireRouter.gridSize;
    return {width, height, unit, gridStep: grid, requestedGridStep: 0.2 * unit,
      rankStep: ceilGrid(width + 1.8 * width), nodeStep: ceilGrid(height + 1.2 * height)};
  }

  function boundsFor(part, sizes) {
    const size = sizes[part.id] || {}, width = size.width || 120, height = size.height || 72;
    const label = size.label || {}, labelWidth = label.width || 0, labelHeight = label.height || 0;
    const center = part.x + (label.x ?? width / 2), top = part.y + (label.y ?? height);
    return {left: Math.min(part.x, center - labelWidth / 2), top: Math.min(part.y, top),
      right: Math.max(part.x + width, center + labelWidth / 2),
      bottom: Math.max(part.y + height, top + labelHeight)};
  }

  function viewportFor(parts, routes, sizes, viewport) {
    if (!parts.length) return {x: 0, y: 0, scale: 1};
    const bounds = parts.map(part => boundsFor(part, sizes));
    const points = routes.flatMap(route => route || []);
    const minX = Math.min(...bounds.map(box => box.left), ...points.map(point => point.x));
    const minY = Math.min(...bounds.map(box => box.top), ...points.map(point => point.y));
    const maxX = Math.max(...bounds.map(box => box.right), ...points.map(point => point.x));
    const maxY = Math.max(...bounds.map(box => box.bottom), ...points.map(point => point.y));
    const scale = Math.min(2, Math.max(0.00001, viewport.width * 0.82 / (maxX - minX)),
      Math.max(0.00001, viewport.height * 0.82 / (maxY - minY)));
    return {scale, x: (viewport.width - (maxX - minX) * scale) / 2 - minX * scale,
      y: (viewport.height - (maxY - minY) * scale) / 2 - minY * scale};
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

  const ceilGrid = value => Math.ceil(value / WireRouter.gridSize) * WireRouter.gridSize;

  // Move connected groups as whole blocks, keeping their internal grid alignment.
  function packGroups(groups, sizes, viewport) {
    if (groups.length < 2) return;
    const blocks = groups.map(group => {
      const boxes = group.map(part => boundsFor(part, sizes));
      const left = Math.min(...boxes.map(box => box.left)), top = Math.min(...boxes.map(box => box.top));
      return {group, left, top,
        width: ceilGrid(Math.max(...boxes.map(box => box.right)) - left) + 72,
        height: ceilGrid(Math.max(...boxes.map(box => box.bottom)) - top) + 60};
    });
    const area = blocks.reduce((sum, block) => sum + block.width * block.height, 0);
    const limit = Math.max(...blocks.map(block => block.width),
      Math.sqrt(area * viewport.width / viewport.height));
    let x = 0, y = 0, bottom = 0;
    for (const block of blocks) {
      if (x && x + block.width > limit + block.width / 2) { x = 0; y = bottom; }
      for (const part of block.group) {
        part.x += ceilGrid(x - block.left);
        part.y += ceilGrid(y - block.top);
      }
      bottom = Math.max(bottom, y + block.height);
      x += block.width;
    }
  }

  function arrange(components, wires, variant = 0, sizes = {}, viewport = null) {
    const parts = components.map(part => ({...part}));
    const metrics = metricsFor(parts, sizes);
    const compact = variant >= 4;
    const boxes = parts.map(part => boundsFor({...part, x: 0, y: 0}, sizes));
    const width = Math.max(120, ...boxes.map(box => box.right - box.left));
    const height = Math.max(72, ...boxes.map(box => box.bottom - box.top));
    const rankStep = ceilGrid(Math.max(width + 48, compact ? 216 : metrics.rankStep)) +
      (variant % 2 ? (compact ? 48 : WireRouter.gridSize) : 0);
    const nodeStep = ceilGrid(Math.max(height + 36, compact ? 132 : metrics.nodeStep)) +
      (variant >= 2 && !compact ? WireRouter.gridSize : 0);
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
      const lane = part => ["fixedTemperature", "thermalConductor", "fixedHeatFlow", "prescribedTemperature"].includes(part.type) ? 0 :
        ["outside", "airFan", "heatRecovery", "coolingCoil", "temperatureSensor", "mixingVolume"].includes(part.type) ? 1 :
        ["waterSource", "waterSink"].includes(part.type) ? 2 : 3;
      const laneCounts = Array.from({length: 4}, (_, index) =>
        Math.max(0, ...columns.map(column => column.filter(part => lane(part) === index).length)));
      const laneOffsets = laneCounts.map((_, index) =>
        laneCounts.slice(0, index).reduce((sum, count) => sum + count, 0));
      columns.forEach((column, x) => column.forEach((part, y) => {
        const laneIndex = lane(part);
        const withinLane = column.slice(0, y).filter(other => lane(other) === laneIndex).length;
        part.x = x * rankStep;
        part.y = top + (laneOffsets[laneIndex] + withinLane) * nodeStep;
        part.rotation = ["fixedTemperature", "fixedHeatFlow", "prescribedTemperature", "realConstant",
          "waterSource", "weatherReader", "coolingCoil", "outside"].includes(part.type) ? 90 : 270;
      }));
      const byId = new Map(group.map(part => [part.id, part]));
      for (const wire of wires) {
        const source = byId.get(wire.from.id), target = byId.get(wire.to.id);
        if (!wire.branch || !source || !target || source.type !== "fixedHeatFlow") continue;
        const x = target.x - 120, y = target.y + nodeStep;
        if (!group.some(part => part !== source && Math.abs(part.x - x) < 144 && Math.abs(part.y - y) < 96)) {
          source.x = x; source.y = y; source.rotation = 0;
        }
      }
      top = Math.max(...group.map(part => part.y)) + nodeStep + 120;
    }
    const medium = parts.find(part => part.type === "medium"), volume = parts.find(part => part.type === "mixingVolume");
    const media = parts.filter(part => ["medium", "waterMedium"].includes(part.type));
    const waterMedium = media.find(part => part.type === "waterMedium");
    const separateMedia = (compact && viewport) || media.length > new Set(media.map(part => part.type)).size;
    if (separateMedia) {
      media.forEach((part, i) => {
        part.x = i * ceilGrid(width + 36); part.y = top; part.rotation = 0;
      });
      if (media.length) groups.push(media);
      if (viewport) packGroups(groups, sizes, viewport);
    } else if (medium && volume) {
      medium.x = volume.x;
      medium.y = volume.y - 120;
      medium.rotation = 0;
    } else if (medium) {
      medium.x = 0; medium.y = top; medium.rotation = 0;
    }
    if (waterMedium && !separateMedia) {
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

  function evaluate(components, wires, preserveManual = false, sizes = {}) {
    const boxes = components.map(part => boundsFor(part, sizes));
    for (let i = 0; i < components.length; i++) {
      const a = components[i];
      if (!Number.isFinite(a.x) || !Number.isFinite(a.y) ||
          Math.abs(a.x) > 1000000 || Math.abs(a.y) > 1000000) return null;
      for (let j = 0; j < i; j++) {
        const first = boxes[i], second = boxes[j];
        if (first.left < second.right && first.right > second.left &&
            first.top < second.bottom && first.bottom > second.top) return null;
      }
    }
    const metrics = metricsFor(components, sizes);
    const strict = Object.keys(sizes).length > 0;
    const router = WireRouter.create(components, wires, strict ? {
      padding: Math.ceil(0.25 * metrics.unit / WireRouter.gridSize) * WireRouter.gridSize,
      labels: Object.fromEntries(Object.entries(sizes).map(([id, size]) => [id, size.label]))
    } : {});
    const routes = wires.map((wire, index) => {
      if (preserveManual && wire.route && !router.validManual(index, wire.route)) return null;
      const route = router.route(index);
      return route && router.validManual(index, route) &&
        (!strict || route.every(point => WireRouter.onGrid(point.x) && WireRouter.onGrid(point.y))) ? route : null;
    });
    if (routes.some(route => !route)) return null;
    const geometry = WireRouter.crossings(wires, routes);
    const crossings = [...geometry.bridges.values()].reduce((sum, values) => sum + values.length, 0);
    let longest = 0, detour = 0;
    let bends = 0, shortSegments = 0, length = 0, overlap = 0;
    const segments = [];
    for (const [wire, route] of routes.entries()) {
      const start = length;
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
      const distance = length-start;
      longest = Math.max(longest,distance);
      detour += distance - Math.abs(route[0].x-route.at(-1).x) - Math.abs(route[0].y-route.at(-1).y);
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
    return {ambiguous: geometry.ambiguous, conflicts: geometry.conflicts,
      conflictWeight: geometry.conflicts.reduce((sum, item) => sum + item.weight, 0),
      routes, crossings, bends, shortSegments, length, longest, overlap,
      score: bends * 90 + shortSegments * 36 + length + detour + longest + backwards * 600 + width * height / 10000};
  }

  function better(a, b) {
    if (!b) return true;
    if (a.ambiguous !== b.ambiguous) return !a.ambiguous;
    if (a.ambiguous && a.conflicts.length !== b.conflicts.length)
      return a.conflicts.length < b.conflicts.length;
    if (a.ambiguous && a.conflictWeight !== b.conflictWeight)
      return a.conflictWeight < b.conflictWeight;
    return a.crossings < b.crossings || (a.crossings === b.crossings &&
      (a.overlap < b.overlap || (a.overlap === b.overlap && a.score < b.score)));
  }

  function reduceConflicts(components, wires, sizes = {}) {
    let parts = components, quality = evaluate(parts, wires, false, sizes);
    if (!quality || !quality.ambiguous) return quality && {components: parts, wires, ...quality};
    let seed = 1234567;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const offsets = [-144, -96, -72, -48, 48, 72, 96, 144];
    const betterConflict = (a, b) => a.conflicts.length < b.conflicts.length ||
      (a.conflicts.length === b.conflicts.length && a.conflictWeight < b.conflictWeight);
    const attempts = Math.min(1200, Math.max(100, Math.floor(24000 / wires.length)));
    for (let attempt = 0; attempt < attempts && quality.ambiguous; attempt++) {
      const conflict = quality.conflicts[Math.floor(random() * quality.conflicts.length)];
      const wire = wires[conflict.wires[Math.floor(random() * 2)]];
      const id = [wire.from.id, wire.to.id][Math.floor(random() * 2)];
      const index = parts.findIndex(part => part.id === id);
      const next = parts.map(part => ({...part}));
      const offset = offsets[Math.floor(random() * offsets.length)];
      if (random() < 0.5) next[index].x += offset;
      else next[index].y += offset;
      if (random() < 0.3) next[index].rotation = (next[index].rotation + 180) % 360;
      const candidate = evaluate(next, wires, false, sizes);
      if (candidate && betterConflict(candidate, quality)) { parts = next; quality = candidate; }
    }

    const parents = new Set(wires.filter(wire => wire.branch).map(wire => wire.branch.parent));
    const shifts = [12, -12, 24, -24, 36, -36, 48, -48, 72, -72, 96, -96, 120, -120, 144, -144];
    const adjusted = new Map(), router = WireRouter.create(parts, wires);
    for (let attempt = 0; attempt < 20 && quality.ambiguous; attempt++) {
      let best = null;
      for (const index of new Set(quality.conflicts.flatMap(item => item.wires))) {
        if (parents.has(index)) continue;
        const route = quality.routes[index];
        for (let segment = 0; segment < route.length - 1; segment++) for (const shift of shifts) {
          const path = WireRouter.shiftSegment(route, segment, shift);
          if (!path || !router.validManual(index, path)) continue;
          const routes = quality.routes.slice();
          routes[index] = path;
          const geometry = WireRouter.crossings(wires, routes);
          const candidate = {conflicts: geometry.conflicts,
            conflictWeight: geometry.conflicts.reduce((sum, item) => sum + item.weight, 0)};
          if (betterConflict(candidate, quality) && (!best || betterConflict(candidate, best)))
            best = {...candidate, index, path};
        }
      }
      if (!best) break;
      adjusted.set(best.index, best.path);
      const changed = wires.map((wire, index) => adjusted.has(index) ? {...wire, route: adjusted.get(index)} : wire);
      const candidate = evaluate(parts, changed, true, sizes);
      if (!candidate) break;
      wires = changed; quality = candidate;
    }
    return {components: parts, wires, ...quality};
  }

  // Remove unused grid lanes without swapping rows, columns or wire bends.
  // A port within its symbol's reserved span must move by exactly the same delta.
  function compact(components, wires, routes) {
    const grid = WireRouter.gridSize;
    function axis(key, center, radius) {
      const spans = new Map();
      for (const route of routes) for (const point of route) spans.set(point[key], grid);
      for (const p of components) spans.set(p[key]+center, radius);
      const intervals = [...spans].map(([v,r]) => [v-r,v+r,v]).sort((a,b)=>a[0]-b[0]);
      const mapped = new Map();
      let end = -Infinity, removed = 0;
      for (const [left,right,value] of intervals) {
        if (Number.isFinite(end)) removed += Math.max(0,left-end);
        mapped.set(value,value-removed);
        end = Math.max(end,right);
      }
      return mapped;
    }
    const xs = axis("x",60,8*grid), ys = axis("y",36,7*grid);
    const parts = components.map(p => ({...p,x:xs.get(p.x+60)-60,y:ys.get(p.y+36)-36}));
    const paths = routes.map(route => route.map(p => ({x:xs.get(p.x),y:ys.get(p.y)})));
    const moved = wires.map((wire,i) => {
      const copy = {...wire,route:paths[i]};
      if (wire.branch) {
        const tap = WireRouter.nearest(paths[wire.branch.parent],paths[i].at(-1));
        if (tap) copy.branch = {...wire.branch,fraction:tap.fraction};
      }
      return copy;
    });
    const quality = evaluate(parts,moved,true);
    return quality && {components:parts,wires:moved,...quality,unchanged:false};
  }

  function optimize(components, originalWires, sizes = {}, viewport = null) {
    // The renderer can move labels. A clear existing route must remain a
    // baseline even when it passes through a label's default anchor.
    const adaptive = viewport?.width > 0 && viewport.height > 0;
    const canCompact = adaptive && originalWires.length > 0;
    const original = evaluate(components, originalWires, true, canCompact ? {} : sizes);
    let unchanged = true;
    if (original && Object.keys(sizes).length) {
      const current = WireRouter.create(components, originalWires);
      unchanged = JSON.stringify(original.routes) ===
        JSON.stringify(originalWires.map((_, index) => current.route(index)));
    }
    let best = null;
    // At equal crossing/overlap counts prefer layouts readable at a larger zoom.
    function consider(candidate) {
      if (!candidate) return;
      if (adaptive && original && !original.ambiguous &&
          (candidate.crossings > original.crossings || candidate.length > original.length ||
           candidate.longest > original.longest ||
           candidate.bends > original.bends && candidate.crossings === original.crossings)) return;
      if (viewport?.width && viewport.height) {
        candidate.view = viewportFor(candidate.components, candidate.routes, sizes, viewport);
        candidate.score += 300 * components.length / candidate.view.scale;
      }
      if (better(candidate, best)) best = candidate;
    }
    if (original) consider({components, wires: originalWires, ...original, unchanged});
    if (canCompact && original && !original.ambiguous &&
        original.routes.every(route => route.every(p => WireRouter.onGrid(p.x) && WireRouter.onGrid(p.y)))) {
      consider(compact(components,originalWires,original.routes));
    }
    const count = adaptive ? 6 : 4;
    if (adaptive && originalWires.some(wire => wire.route)) {
      const wires = originalWires.map(({route, ...wire}) => wire);
      const quality = evaluate(components, wires, false, sizes);
      if (quality) consider({components, wires, ...quality, unchanged: false});
    }
    for (let variant = 0; variant < count; variant++) {
      const parts = arrange(components, originalWires, variant, sizes, viewport);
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
        const x = source.x + (port.dx === 0 ? WireRouter.snap(nearest.point.x - port.x) : 0);
        const y = source.y + (port.dy === 0 ? WireRouter.snap(nearest.point.y - port.y) : 0);
        if (!parts.some(part => part !== source && Math.abs(part.x - x) < 120 &&
            Math.abs(part.y - y) < 72)) {
          source.x = x; source.y = y;
        }
        wire.branch.fraction = Math.max(0.000001, Math.min(0.999999, nearest.fraction));
      }
      const quality = evaluate(parts, wires, false, sizes);
      if (!quality) continue;
      if (original && !original.ambiguous &&
          (quality.ambiguous || quality.crossings > original.crossings)) continue;
      consider({components: parts, wires, ...quality, unchanged: false});
    }
    if (!best || best.ambiguous) for (let variant = 0; variant < count; variant++) {
      const parts = arrange(components, originalWires, variant, sizes, viewport);
      const wires = originalWires.map(wire => {
        const copy = {...wire};
        if (wire.branch) copy.branch = {...wire.branch};
        delete copy.route;
        return copy;
      });
      const candidate = reduceConflicts(parts, wires, sizes);
      if (candidate) consider({...candidate, unchanged: false});
      if (best && !best.ambiguous) break;
    }
    return best;
  }
  return {arrange, optimize, metricsFor, viewportFor};
})();
