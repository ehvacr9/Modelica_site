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

  // Reserve lanes before moving equipment. Keep wire indices stable because
  // branch.parent refers to the original array, even when routing in reverse.
  function separateRoutes(parts, originalWires, sizes) {
    const wires=originalWires.map(({route,...wire})=>wire);
    const order=wires.map((_,i)=>i);
    let best=null;
    for (let pass=0;pass<3;pass++) {
      const router=WireRouter.create(parts,wires,{separate:true});
      if (pass===1) order.reverse();
      if (pass===2) {
        if (!best) break;
        const priority=new Set(best.conflicts.flatMap(c=>c.wires));
        order.sort((a,b)=>Number(priority.has(b))-Number(priority.has(a)) || a-b);
      }
      if (!order.every(i=>router.route(i))) continue;
      const routed=wires.map((wire,i)=>({...wire,route:router.route(i)}));
      const quality=evaluate(parts,routed,true,sizes);
      if (!quality) continue;
      if (better(quality,best)) best={components:parts,wires:routed,...quality};
      if (!best.ambiguous) return best;
    }
    return best && shiftConflicts(parts,best.wires,best,sizes);
  }

  function betterConflict(a,b) {
    return a.conflicts.length < b.conflicts.length ||
      (a.conflicts.length === b.conflicts.length && a.conflictWeight < b.conflictWeight);
  }

  function reduceConflicts(components, wires, sizes = {}) {
    let parts = components, quality = evaluate(parts, wires, false, sizes);
    if (!quality || !quality.ambiguous) return quality && {components: parts, wires, ...quality};
    let seed = 1234567;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const offsets = [-144, -96, -72, -48, 48, 72, 96, 144];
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

    return shiftConflicts(parts,wires,quality,sizes);
  }

  function shiftConflicts(parts,wires,quality,sizes) {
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
    // As in the baseline evaluation, the UI can relocate labels after routing.
    if ((!best || best.ambiguous) && originalWires.length) {
      const repaired=separateRoutes(components,originalWires,adaptive ? {} : sizes);
      if (repaired) consider({...repaired,unchanged:false});
    }
    return best;
  }
  // Tutorial coordinates are columns, rows, clockwise rotation and optional
  // vertical port offset. Keep shared equipment in the same lanes across lessons.
  // FourPipe orthogonal paths in grid units, in the order of StudioParts.fourPipe.
  const fanCoilRoutes=[
    [134,3,146,3],
    [134,129,146,129],
    [152,129,163,129,163,115,164,115],
    [152,129,153,129,153,31,164,31],
    [92,59,90,59,90,78,95,78,95,76],
    [110,59,109,59,109,77,97,77,97,76],
    [62,29,92,29],
    [62,31,92,31],
    [93,28,93,27,60,27,60,28],
    [93,34,93,35,81,35,81,45,80,45],
    [74,45,62,45],
    [56,45,55,45,55,36,61,36,61,34],
    [98,3,99,3,99,26,95,26,95,28],
    [116,3,117,3,117,27,97,27,97,28],
    [98,32,128,32],
    [98,30,128,30],
    [131,28,131,27,127,27,127,13,131,13,131,14],
    [131,20,131,21,59,21,59,28],
    [152,3,153,3,153,30,135,30,135,31,134,31],
    [170,3,171,3,171,27,135,27,135,29,134,29],
    [170,31,171,31,171,35,135,35,135,33,134,33],
    [8,17,55,17,55,29,56,29],
    [8,17,9,17,9,30,56,30],
    [8,31,56,31],
    [8,45,12,45,12,32,56,32],
    [8,45,54,45,54,33,56,33],
    [2,59,1,59,1,27,57,27,57,28],
    [8,59,53,59,53,26,58,26,58,28],
    [8,73,52,73,52,35,57,35,57,34],
    [8,87,9,87,9,78,64,78,64,37,58,37,58,34],
    [8,101,65,101,65,38,59,38,59,34],
    [8,115,9,115,9,102,66,102,66,39,60,39,60,34],
    [62,71,92,71],
    [62,73,92,73],
    [62,75,92,75],
    [93,70,93,69,60,69,60,70],
    [93,76,93,77,81,77,81,87,80,87],
    [74,87,62,87],
    [56,87,55,87,55,79,61,79,61,76],
    [95,0,95,-1,100,-1,100,68,95,68,95,70],
    [113,0,113,-1,101,-1,101,69,97,69,97,70],
    [98,74,128,74],
    [98,72,128,72],
    [131,70,131,69,127,69,127,55,131,55,131,56],
    [131,62,131,63,59,63,59,70],
    [152,3,154,3,154,73,134,73],
    [170,3,172,3,172,71,134,71],
    [170,115,171,115,171,75,134,75],
    [8,17,9,17,9,16,51,16,51,71,56,71],
    [8,17,10,17,10,72,56,72],
    [8,31,11,31,11,74,54,74,54,73,56,73],
    [8,45,9,45,9,58,50,58,50,75,55,75,55,74,56,74],
    [8,45,9,45,9,46,49,46,49,76,55,76,55,75,56,75],
    [2,59,1,59,1,69,57,69,57,70],
    [8,59,9,59,9,68,58,68,58,70],
    [8,73,9,73,9,77,57,77,57,76],
    [8,87,54,87,54,80,58,80,58,76],
    [8,101,9,101,9,88,53,88,53,81,59,81,59,76],
    [8,115,42,115,42,91,64,91,64,80,60,80,60,76],
    [62,113,92,113],
    [62,115,92,115],
    [62,117,92,117],
    [93,112,93,111,60,111,60,112],
    [93,118,93,119,81,119,81,129,80,129],
    [74,129,62,129],
    [56,129,55,129,55,120,61,120,61,118],
    [95,6,95,7,89,7,89,110,95,110,95,112],
    [113,6,113,7,102,7,102,111,97,111,97,112],
    [98,116,128,116],
    [98,114,128,114],
    [131,112,131,111,127,111,127,97,131,97,131,98],
    [131,104,131,105,59,105,59,112],
    [170,3,171,3,171,2,173,2,173,111,135,111,135,113,134,113],
    [170,115,171,115,171,119,135,119,135,117,134,117],
    [8,17,9,17,9,13,0,13,0,111,55,111,55,113,56,113],
    [8,17,10,17,10,12,-1,12,-1,110,53,110,53,114,56,114],
    [8,31,9,31,9,33,48,33,48,115,56,115],
    [8,45,9,45,9,44,47,44,47,117,55,117,55,116,56,116],
    [8,45,9,45,9,47,46,47,46,118,55,118,55,117,56,117],
    [2,59,-2,59,-2,109,57,109,57,112],
    [8,59,9,59,9,60,45,60,45,108,58,108,58,112],
    [8,73,9,73,9,71,44,71,44,119,57,119,57,118],
    [8,87,10,87,10,121,58,121,58,118],
    [8,101,9,101,9,100,43,100,43,122,59,122,59,118],
    [8,115,9,115,9,123,60,123,60,118]
  ];
  function tutorial(sample) {
    if (CircuitEngine.isAhu(sample.tutorial) || CircuitEngine.equipmentExamples.has(sample.tutorial)) {
      const router=WireRouter.create(sample.components,sample.wires,{separate:true});
      const wires=sample.wires.map((w,i)=>({...w,route:router.route(i)}));
      if (/^McQuiston\.Example3_[57]$/.test(sample.tutorial)) {
        // Share the pressure line to each inlet's psychrometer and density block.
        // The mixed-air sensor taps that line below the upper inlet bank.
        const shared=wires.map((w,i)=>{
          if (!/^pressure[12]?$/.test(w.from.id) || !w.route) return w;
          const a=w.route[0], b=w.route.at(-1);
          let route;
          if (w.to.id.startsWith("density") && a.y===b.y) route=[a,b];
          if (w.to.id==="mixedWet") {
            const tap=a.x+17*WireRouter.gridSize, lane=a.y+7*WireRouter.gridSize;
            const rise=b.x-2*WireRouter.gridSize;
            route=[a,{x:tap,y:a.y},{x:tap,y:lane},{x:rise,y:lane},{x:rise,y:b.y},b];
          }
          return route && router.validManual(i,route) ? {...w,route} : w;
        });
        if (!WireRouter.crossings(shared,shared.map(w=>w.route)).ambiguous) return {...sample,wires:shared};
      }
      return {...sample,wires};
    }
    if (sample.tutorial==="FanCoils.FourPipe") {
      return {...sample,wires:sample.wires.map((w,i)=>({...w,route:fanCoilRoutes[i].flatMap((x,j,row)=>
        j%2 ? [] : [{x:x*12,y:row[j+1]*12}])}))};
    }
    const [family, name] = sample.tutorial.split(".");
    const stage = Number(name.match(/\d+$/)?.[0]);
    const house = family === "SimpleHouse", cdl = family === "CDL";
    const plant = family==="ChillerPlant";
    if (!house && !cdl && family !== "Boiler" && !plant) return null;
    const boiler = family === "Boiler";
    const positions = name==="Guideline36" ? {
      MediumA:[0,0,0],MediumW:[1,0,0],weaDat:[6,0,90],weaBus:[7,0,270],
      airSupTemSet:[0,4,90],temDif:[0,2],hys:[1,2],truDel:[2,2],conInt:[4,0,90],
      hys1:[1,3],truDel1:[2,3],conInt1:[3,2,90],intSwi1:[4,3],chiWatResReq:[5,1],
      conPID:[1,5],greThr:[2,5],conInt2:[3,4,90],conInt3:[3,6,90],intSwi2:[4,5],
      greThr1:[4,4],chiPlaReq:[5,4],chiPla:[6,2],cooCoiVal:[7,2],bou:[8,3,90],
      outAir:[9,1,0],retAir:[10,4],mixAir:[9,4,90],cooCoi:[7,4,0],supAirTem:[6,4,90],sinAir:[6,5,180]
    } : name==="DataCenter" && sample.tutorial.endsWith(".Renewables") ? {
      dataCenterContinuousTimeControl:[0,3,270],weaBus:[0,1,270],
      pv:[2,0],winTur:[2,1],con:[1,2],bat:[2,2],dcLoad:[2,3],
      conv:[4,1],gri:[5,1],acLoad:[4,4]
    } : plant ? {
      // Controls at left, condenser loop above the chilled-water and air loops.
      MediumA:[0,0,0],MediumW:[1,0,0],datTow:[10,0,0],
      weaData:[3,0,90],weaBus:[4,0],cooTowFanCon:[6,0],cooTow:[7,0],pumCW:[8,0],TCWLeaTow:[9,0],
      expTowTApp:[3,2],wseCon:[4,2],val4:[6,1,90],wse:[7,2,90],val5:[8,1,90],chi:[9,2,90],expVesChi:[10,1],
      greaterThreshold:[4,1],or1:[5,1],mCWFlo:[5,0],
      chiSwi:[2,3],chiCon:[3,3],KMinusU:[4,3],
      val3:[6,3],val1:[7,4],TCHWEntChi:[8,4],val6:[10,3],valByp:[9,4],
      TAirSet:[0,5],feedback:[1,5],triAndRes:[2,5],linPieTwo:[3,5],gain:[4,5],
      pumCHW:[5,5,0],TCHWLeaCoi:[5,4,0],expVesCHW:[5,6,0],cooCoi:[8,6,90],
      mFanFlo:[10,6,180],fan:[10,7,90],TAirSup:[9,7,90],roo:[8,7,90],
      PHVAC:[0,6],EHVAC:[1,6],PIT:[0,7],EIT:[1,7]
    } : house ? {
      // Weather, wall conduction and solar gain.
      weaDat:[0,4,90], weaBus:[1,4,270], TOut:[2,4],
      walRes:[3,4], walCap:[Math.min(6,stage+3),4], gaiWin:[2,5], win:[3,5],
      MediumAir:[0,3,0], MediumWater:[1,3,0], conRes:[5,3,0], zon:[6,2,180],
      // Heating loop and thermostat.
      heaWat:[5,6], rad:[6,6], pum:[5,7,90], bouWat:[4,7,90],
      conHea:[3,6,270], conPum:[3,7,270], senTemZonAir:[4,3,90],
      hysRad:[1,6], not1:[2,6], booRea:[3,6], booRea1:[3,7],
      // Ventilation, fan and damper commands.
      bouAir:[0,0,0], hexRec:[1,0,90], TFanIn:[2,0,270,-12],
      fan:[3,0,270,-12], TFanOut:[4,0,270,-12], vavDam:[5,0,270,-12],
      hysAir:[4,2,270], booRea2:[5,1,180], booRea3:[3,1,180]
    } : {
      // Room and envelope.
      MediumA:[0,0,0], MediumW:[1,0,0], weaDat:[2,0,90], weaBus:[3,0],
      TOut:[4,0,90], theCon:[5,0], vol:[8,0], heaCap:[7,-1,180],
      timTab:[6,-2,180], preHea:[6,-1,0], temRoo:[7,1,0], senTOut:[4,1,90],
      // Supply runs left to right. Return and bypass taps line up underneath.
      boi:[0,3], pumBoi:[1,3], spl1:[2,3], spl:[3,3], valRad:[4,3],
      mix:[5,3], pumRad:[6,3], temSup:[7,3], rad:[8,3],
      preSou:[-1,5,90], temRet:[1,5,90], valBoi:[2,5,90], mix2:[3,5,90],
      spl4:[4,5,90], spl2:[5,5,90], sou:[5,3,90], sin:[9,3,270],
      // Open-loop inputs and setpoints.
      const:[3,6,270], conBoi:[1,4,180], const1:[0,4,180],
      y1:[6,4,180], y2:[2,6,0], y3:[0,4,180], y4:[4,2,180], y5:[1,4,180],
      TSetBoiRet:[0,6,90], conPIDBoi:[1,6], conPIDRad:[4,2,0],
      TSetSup:[5,2,180], TSupMin:[5,1,180], TSupMax:[6,2,180], TRooMin:[6,1,270],
      // CDL controllers.
      conBoiRet:[2,6,180], conRadSup:[4,2,0], conSysSta:[3,1,90],
      conEquSta:[0,1,180], boiSigCon:[0,4,180], boiPumCon:[1,4,180], radPumCon:[6,4,180],
      // Boiler pump enable and firing sequence.
      hysPum:[6,1,90], not1:[5,1,90], booToReaRad:[6,4,180],
      hysTOut:[3,1,90], not2:[2,1,90], and1:[2,2,90],
      hysTBoi:[0,1], not3:[1,1], and2:[1,2,90],
      booToReaRad1:[1,4,180], booToReaRad2:[0,4,180]
    };
    if (boiler && stage < 3) Object.assign(positions,{MediumA:[4,-1,0], MediumW:[4,1,0]});
    if (boiler && stage >= 5) Object.assign(positions,{
      hysPum:[5,-1,90], not1:[4,-1,90]
    });
    if (boiler && stage === 7) Object.assign(positions,{
      MediumA:[2,-1,0], MediumW:[3,-1,0], stateGraphRoot:[-4,-1,0],
      alternative:[-2,1,90], pumpsOn:[-2,0,270],
      T4:[-1,0,180], allOff:[0,0,0], T1:[0,2,0], T2:[-3,2,90], boilerOn:[-4,2,90], T3:[-4,1,270],
      lessThreshold:[2,1,90], lessThreshold1:[2,2,90], and3:[1,1,90],
      greThrTRoo:[1,-2,90], greThrTROut:[1,-1,90], or1:[-1,-1,270],
      lessThreshold2:[-3,0,0], greThrBoi:[-4,3,90], not1:[1,0,90]
    });
    if (sample.components.some(p=>!Object.hasOwn(positions,p.id))) return null;
    const column = 192, rowHeight = 168;
    const parts = sample.components.map(part => {
      const [col,row,rotation=270,offset=0] = positions[part.id];
      return {...part, x:col*column, y:row*rowHeight+offset, rotation};
    });
    const wires = sample.wires.map(w => ({...w}));
    // Anchor thermal branches on the horizontal conductor rather than
    // running a bundle of parallel lines into a single port.
    const [source, target, taps] = house
      ? ["walRes", "walCap", {win:4.25, conRes:5, rad:5.5}]
      : ["theCon", "vol", {preHea:6, heaCap:7, temRoo:7, rad:7.5}];
    const parent = wires.findIndex(w => w.from.id === source && w.to.id === target);
    if (parent >= 0) {
      const {from,to} = wires[parent];
      const start = WireRouter.port(parts.find(p => p.id === source),from.port);
      const end = WireRouter.port(parts.find(p => p.id === target),to.port);
      for (const w of wires.slice(parent+1)) {
        if (w.to.id !== target || !Object.hasOwn(taps,w.from.id)) continue;
        const x = taps[w.from.id]*column + 60;
        w.branch = {parent, fraction:(x-start.x)/(end.x-start.x)};
      }
    }
    const router = WireRouter.create(parts,wires,{separate:true});
    for (const [i,w] of wires.entries()) w.route = router.route(i);
    if (wires.some(w => !w.route)) return null;
    return {...sample, components:parts, wires};
  }

  return {arrange, optimize, metricsFor, viewportFor, tutorial};
})();
