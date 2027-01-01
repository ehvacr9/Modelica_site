"use strict";

const WireRouter = (() => {
  const clearance = 12;
  const gridSize = 12;
  const snap = value => Math.round(value / gridSize) * gridSize || 0;
  const onGrid = value => Math.abs(value - snap(value)) < 1e-8;

  // Side (left, top, right, bottom at 270°) and tangential grid offset.
  const controlPins=[[0,24],[0,12],[0,0],[0,-12],[0,-24],[1,-24],[1,-12],[3,24],[3,12],[3,0],[3,-12],[3,-24],[1,0],[1,12],[2,-24],[2,0],[2,24]];
  const coilPins=[[0,24],[0,0],[3,24],[1,-24],[2,-12],[2,12],[1,0],[1,24],[0,-24],[3,0],[3,-24]];
  const zonePins=[[0,-12],[0,12],[1,0],[2,-24],[2,0],[2,24]];
  // Ordered by the connector declarations in StudioParts. Each side runs
  // clockwise, so the opposite face reverses the tangential offset.
  const row=(side,...offsets)=>offsets.map(offset=>[side,offset]);
  const bank=(side)=>row(side,-36,-24,-12,0,12,24);
  const fiveZone=[...row(2,-24,-12,0,12,24),...row(1,24,12,0,-12,-24),
    ...row(0,-12,12),...row(3,24,12,0,-12,-24),[0,-24]];
  const dxPins=[[0,0],[2,0],[0,24],[1,0],[3,0]];
  const topSignal=[[0,0],[2,0],[1,0]];
  const terminalPins=[[3,0],[0,0],[2,0],[1,-12],[1,12],[2,24]];
  const coilWaterFirst=[[0,12],[2,-12],[0,-12],[2,12]];
  const ahuPins={
    dd_cor:terminalPins,dd_sou:terminalPins,dd_eas:terminalPins,dd_wes:terminalPins,
    dd_nor:[...terminalPins.slice(0,5),[0,24],[0,-24],[2,24]],
    dd_heaCoi:coilWaterFirst,dd_cooCoi:coilWaterFirst,dd_preHeaCoi:coilWaterFirst,
    dd_sinCoo:[[2,0]],dd_souCoo:[[2,0]],dd_souHea:row(2,-12,12),dd_sinHea:row(2,-12,12),
    dd_weaDat:[[2,0]],dd_amb:[[3,0],[2,0],[1,0]],
    dd_TOut:[[2,0],[0,0]],dd_TRooAir:[...row(3,12,0,-12,-24,24),[0,0]],
    dd_eco:[[1,0],[0,0],[1,24],[2,0],[3,0]],
    dd_splCol2:[[1,0],[2,0],[0,0]],
    dd_gaiPumPreCoi:[[2,0],[0,0]],
    dd_conFanSupHot:[[0,0],[0,24],[2,0],[3,0]],dd_conFanSupCol:[[0,0],[0,24],[2,0],[3,0]],
    dd_conFanRet:[[0,0],[2,0],[0,24],[3,0]],
    dd_heaCoiCon:[[0,0],[3,0],[2,0]],dd_conCooCoi:[[2,0],[3,0],[0,0]],dd_conTMix:[[2,0],[0,0],[3,0]],
    // Equipment ports follow the physical circuit first, then the signal leads.
    dd_fanSupCol:topSignal,dd_fanSupHot:topSignal,dd_fanRet:[[0,0],[2,0],[3,0]],dd_pumPreHea:topSignal,
    dd_valCoo:topSignal,dd_valHea:topSignal,dd_valPreHea:topSignal,
    dd_TMix:topSignal,dd_TRet:topSignal,dd_TPreHeaCoi:topSignal,dd_TCoiHea:topSignal,dd_TCoiCoo:topSignal,dd_VOut1:topSignal,
    dd_splSupRoo1Hot:[[2,0],[3,0],[0,0]],dd_splSupRoo1Col:[[2,0],[3,0],[0,0]],
    dd_splSupNorHot:[[0,0],[3,0],[2,0]],dd_splSupNorCol:[[0,0],[3,0],[2,0]],
    dd_splRetRoo1:[[2,0],[3,0],[0,0]],dd_splRetNor:[[2,0],[3,0],[0,0]],
    dd_splRetSou:[[2,0],[0,0],[3,0]],dd_splRetEas:[[2,0],[0,0],[3,0]],
    supplyAirHeater:topSignal,airHeaterU:topSignal,
    mixAirVolume:[[0,18],[0,-18],[2,0],[1,0]],waterFractionProbe:topSignal,dryAirRatio:[[0,0],[2,0]],
    moistVolume:[[0,0],[2,0],[1,0],[3,0],[1,24]],
    heatMeter:topSignal,airFlowTX:[[2,0],[0,-12],[0,12]],
    inverse:[[0,0],[3,-24],[2,0],[3,0]],division:[[0,12],[0,-12],[2,0]],product:[[0,12],[0,-12],[2,0]],
    wetTemperature:[[0,24],[1,0],[0,-24],[2,0]],airDensity:[[0,24],[1,0],[0,-24],[2,0]],
    airFractions:[[0,12],[0,-12],[2,-12],[2,12]],
    plateValve:topSignal,hotPID:[[0,0],[3,0],[2,0]],
    plateNTU:[[0,12],[2,-12],[2,12],[0,-12]],
    flowWetCoil:[[0,12],[2,-12],[2,12],[0,-12]],
    humidityProbe:topSignal,enthalpyMeter:[[0,0],[2,0],[3,0]],
    tankLayers:[[0,12],[2,12],[0,-12],[1,0]],tankEnhanced:[[0,12],[2,12],[0,-12],[1,0]],
    tankSupply:[[0,-12],[0,12],[2,0]],tankReturn:[[0,12],[0,-12],[2,0]],
    weightedSum:[[0,12],[0,-12],[2,0]],airSpace:[[3,0],[1,0],[0,0]],
    variableAirSink:[[0,0],[1,0]],variableWaterSink:[[0,0],[1,0]],
    coolPID:[[0,0],[3,0],[2,0]],
    coilValveEq:topSignal,speedPump:topSignal,
    testProbe:topSignal, inletAir:[[0,0],[3,0],[2,0]],
    tempBand:topSignal,twoStage:topSignal,dxP:topSignal,
    testTower:[[0,0],[3,0],[2,0],[1,0],[1,24]],
    towerVolume:[[2,0],[3,0],[0,-24],[0,12]],
    dxFan:topSignal, dxRoom:[[0,0],[3,0],[0,-24],[1,0]],
    dxSingleSpeed:dxPins,dxMultiStage:dxPins,dxVariableSpeed:dxPins,
    co2Suite:[[0,12],[0,-12],[3,0],[1,0]],
    primaryPump:[[0,0],[2,0],[1,12],[1,-12]],waterRef:[[2,-12],[2,12]],
    waterPressure:[[1,0],[3,0],[0,0]],ductPressure:[[3,0],[1,0],[0,0]],
    branchLoad:[[0,0],[2,0],[3,-12],[3,12],[1,0]],
    returnDelay3:[[0,0],[2,0],[3,0]],returnDelay4:[[0,0],[2,0],[3,0],[1,0]],
    curveFan:topSignal,eulerFan:topSignal,efficiencyFan:topSignal,resetDamper:topSignal,
    outsidePressure:[[2,-12],[2,12],[0,0]],supplyDpFan:topSignal,returnDpFan:[[0,0],[2,0],[3,0]],
    mixingBox:[[0,12],[2,-12],[2,12],[0,-12],[3,0]],
    injection:[[0,12],[0,-12],[2,12],[2,-12],[1,-24],[1,0],[1,24]],
    airSix:[...row(2,24,12,0,-12,-24),[1,0]],
    dxOutside:[...row(2,-24,-12,0,12,24),[3,0],[0,0]],
    dxRecovery:[[0,12],[2,-12],[2,12],[0,-12]],
    ratedWetCoil:[[0,12],[2,-12],[0,-12],[2,12]],
    eirMcQuay:[[0,12],[2,-12],[0,-12],[2,12],[1,0],[3,0]],
    mzASHRAE2006:fiveZone,mzGuideline36:fiveZone,
    mzFloor:[...row(0,24,12,0,-12,-24),...row(1,-24,-12,0,12,24),...row(3,-12,12)],
    szController:[...bank(0),...bank(3),...bank(1),...bank(2)],
    szVav:[[2,-12],[2,12],[1,0],[0,12],[1,-24],[3,0],[0,0],[0,-12],[0,-24],[1,12],[1,24],[2,-24],[2,0],[2,24],[3,-24]],
    szZone:[[0,12],[0,-12],[1,0],[3,0]],
    ahuEnergy:[...row(0,24,12,-12,-24),[2,0]],
    ahuWater:row(0,12,-12),ahuAir2:row(0,0,24),ahuAir3:row(0,0,24,-24)
  };
  function port(part, name) {
    const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const rotation = part.rotation === undefined ? 0 : part.rotation;
    if(part.type.startsWith("dd_") && !ahuPins[part.type]) {
      const i=Number(name.slice(3));
      const side=[0,2,3,1][i%4], offset=[0,24,-24,12][Math.floor(i/4)];
      const [dx,dy]=directions[(rotation/90+side)%4];
      return {x:part.x+60+dx*36-dy*offset,y:part.y+36+dy*36+dx*offset,dx,dy};
    }
    const pins=ahuPins[part.type] || (part.type==="fcuZone"?zonePins:part.type.startsWith("fcuControl")?controlPins:
      ["fcuNone","fcuWaterBased","fcuElectric"].includes(part.type)?coilPins:null);
    if (pins) {
      const [side,offset]=pins[Number(name.slice(3))];
      const [dx,dy]=directions[(rotation/90+side)%4];
      return {x:part.x+60+dx*36-dy*offset,y:part.y+36+dy*36+dx*offset,dx,dy};
    }
    if (/^pin[0-5]$/.test(name)) {
      const i = Number(name.at(-1));
      const side = [0,2,3,1,0,2][i];
      const [dx,dy] = directions[(rotation / 90 + side) % 4];
      const offset = i >= 4 ? 24 : 0;
      return {x:part.x + 60 + dx*36 - dy*offset, y:part.y + 36 + dy*36 + dx*offset, dx, dy};
    }
    const exchanger = ["heatRecovery", "coolingCoil"].includes(part.type);
    const outsidePort = part.type === "outside" && ["p", "n", "fluid3"].includes(name);
    const waterArrayPort = ["waterSource", "waterSink"].includes(part.type) && ["p", "fluid2", "fluid3"].includes(name);
    const weatherInput = part.type === "weatherReader" && (name === "pressure" || name === "temperature");
    const side = exchanger ? (name === "n" || name === "fluid1" ? 2 : 0) :
      outsidePort || waterArrayPort ? 0 : part.type === "outside" && name === "signal" ? 2 :
      part.type === "mixingVolume" && ["fluid1", "fluid2", "fluid3"].includes(name) ? 2 : name === "n" || weatherInput ? 2 : name === "signal" ? 1 :
      name === "fluid1" || name === "fluid2" ? 3 : 0;
    const direction = directions[(rotation / 90 + side) % 4];
    const offset = exchanger ? (name === "p" || name === "n" ? 12 : -12) :
      outsidePort ? (name === "p" ? -12 : name === "n" ? 12 : 0) :
      waterArrayPort ? (name === "fluid2" ? -12 : name === "fluid3" ? 12 : 0) :
      weatherInput ? (name === "pressure" ? -12 : 12) :
      name === "fluid1" ? -12 : name === "fluid2" ? 12 : 0;
    const clockwise = rotation / 90;
    const tangent = (exchanger || outsidePort || waterArrayPort || weatherInput || part.type === "mixingVolume" ? [[1, 0], [0, 1], [-1, 0], [0, -1]] :
      [[0, 1], [-1, 0], [0, -1], [1, 0]])[clockwise];
    return {x: part.x + 60 + direction[0] * 36 + tangent[0] * offset,
      y: part.y + 36 + direction[1] * 36 + tangent[1] * offset,
      dx: direction[0], dy: direction[1]};
  }

  function intersects(a, b, rect) {
    if (a.x === b.x)
      return a.x > rect.left && a.x < rect.right &&
        Math.max(a.y, b.y) > rect.top && Math.min(a.y, b.y) < rect.bottom;
    return a.y > rect.top && a.y < rect.bottom &&
      Math.max(a.x, b.x) > rect.left && Math.min(a.x, b.x) < rect.right;
  }

  function simplify(points) {
    const result = [];
    for (const point of points) {
      const last = result.at(-1), previous = result.at(-2);
      if (last && last.x === point.x && last.y === point.y) continue;
      if (previous && ((previous.x === last.x && last.x === point.x &&
          (last.y - previous.y) * (point.y - last.y) >= 0) ||
          (previous.y === last.y && last.y === point.y &&
          (last.x - previous.x) * (point.x - last.x) >= 0))) result.pop();
      result.push(point);
    }
    return result;
  }

  function shiftSegment(points, index, offset, moveEnd = false) {
    const start = points[index], end = points[index + 1];
    if (!start || !end || (start.x !== end.x && start.y !== end.y)) return null;
    const horizontal = start.y === end.y;
    const length = horizontal ? Math.abs(end.x - start.x) : Math.abs(end.y - start.y);
    const needed = (index === 0 ? clearance : 0) + (index + 1 === points.length - 1 && !moveEnd ? clearance : 0);
    if (length <= needed) return null;
    const sign = horizontal ? Math.sign(end.x - start.x) : Math.sign(end.y - start.y);
    const a = {...start}, b = {...end};
    if (index === 0) {
      if (horizontal) a.x += sign * clearance;
      else a.y += sign * clearance;
    }
    if (index + 1 === points.length - 1 && !moveEnd) {
      if (horizontal) b.x -= sign * clearance;
      else b.y -= sign * clearance;
    }
    const movedA = {...a}, movedB = {...b};
    if (horizontal) { movedA.y += offset; movedB.y += offset; }
    else { movedA.x += offset; movedB.x += offset; }
    const before = index === 0 ? [start, a] : points.slice(0, index);
    const after = index + 1 === points.length - 1 ? (moveEnd ? [] : [b, end]) : points.slice(index + 2);
    return simplify([...before, movedA, movedB, ...after]);
  }

  function moveEndpoint(points, endpoint, atStart) {
    endpoint = {x: endpoint.x, y: endpoint.y};
    const route = atStart ? points : [...points].reverse();
    if (route.length < 2) return null;
    const [old, next] = route;
    const vertical = old.x === next.x;
    let result;
    if (route.length === 2) {
      let middle = vertical ? (endpoint.y + next.y) / 2 : (endpoint.x + next.x) / 2;
      if (onGrid(endpoint.x) && onGrid(endpoint.y) && onGrid(next.x) && onGrid(next.y)) middle = snap(middle);
      result = vertical
        ? [endpoint, {x: endpoint.x, y: middle}, {x: next.x, y: middle}, next]
        : [endpoint, {x: middle, y: endpoint.y}, {x: middle, y: next.y}, next];
    } else {
      const direction = vertical ? Math.sign(next.y - old.y) : Math.sign(next.x - old.x);
      const distance = vertical ? (next.y - endpoint.y) * direction : (next.x - endpoint.x) * direction;
      const extension = distance < clearance ? clearance - distance : 0;
      const corner = vertical ? {x: endpoint.x, y: next.y + direction * extension} :
        {x: next.x + direction * extension, y: endpoint.y};
      const remaining = route.slice(2).map(point => ({...point}));
      if (extension && remaining.length > 1) {
        if (vertical) remaining[0].y = corner.y;
        else remaining[0].x = corner.x;
      }
      result = [endpoint, corner, ...remaining];
    }
    result = simplify(result);
    return atStart ? result : result.reverse();
  }

  function pointAt(route, fraction) {
    const lengths = route.slice(1).map((p, i) => Math.abs(p.x - route[i].x) + Math.abs(p.y - route[i].y));
    const total = lengths.reduce((a, b) => a + b, 0);
    if (!total) return null;
    let remaining = total * fraction;
    if (route.every(p => onGrid(p.x) && onGrid(p.y))) {
      remaining = snap(remaining);
      if (fraction > 0 && fraction < 1 && total >= 2 * gridSize)
        remaining = Math.max(gridSize, Math.min(total - gridSize, remaining));
    }
    for (let i = 0; i < lengths.length; i++) {
      if (remaining <= lengths[i] || i === lengths.length - 1) {
        const ratio = Math.max(0, Math.min(1, remaining / lengths[i]));
        const x = route[i].x + (route[i + 1].x - route[i].x) * ratio;
        const y = route[i].y + (route[i + 1].y - route[i].y) * ratio;
        return {x: onGrid(x) ? snap(x) : x, y: onGrid(y) ? snap(y) : y};
      }
      remaining -= lengths[i];
    }
    return null;
  }

  function nearest(route, point) {
    let best = null, travelled = 0;
    const total = route.slice(1).reduce((sum, p, i) =>
      sum + Math.abs(p.x - route[i].x) + Math.abs(p.y - route[i].y), 0);
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i];
      const x = Math.max(Math.min(a.x, b.x), Math.min(Math.max(a.x, b.x), point.x));
      const y = Math.max(Math.min(a.y, b.y), Math.min(Math.max(a.y, b.y), point.y));
      const length = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
      const distance = Math.hypot(point.x - x, point.y - y);
      if (!best || distance < best.distance) best = {point: {x, y}, segment: i - 1,
        fraction: (travelled + Math.abs(x - a.x) + Math.abs(y - a.y)) / total, distance};
      travelled += length;
    }
    return best;
  }

  function crossings(wires, routes) {
    const parents = new Map();
    const key = end => `${end.id}.${end.port}`;
    function find(name) {
      if (!parents.has(name)) parents.set(name, name);
      if (parents.get(name) !== name) parents.set(name, find(parents.get(name)));
      return parents.get(name);
    }
    for (const wire of wires) parents.set(find(key(wire.from)), find(key(wire.to)));
    const nets = wires.map(wire => find(key(wire.from)));
    const segments = [];
    routes.forEach((route, wire) => {
      if (!route) return;
      for (let i = 1; i < route.length; i++) {
        const a = route[i - 1], b = route[i];
        if (a.x !== b.x || a.y !== b.y) segments.push({a, b, wire, index: i - 1, net: nets[wire], horizontal: a.y === b.y});
      }
    });
    const candidates = new Map(), bridges = new Map(), bridgeSources = new Map(), crossings = [];
    const conflicts = new Map();
    let ambiguous = false;
    function conflict(a, b, weight = gridSize) {
      ambiguous = true;
      const first = Math.min(a, b), second = Math.max(a, b), id = `${first}:${second}`;
      const item = conflicts.get(id) || {wires: [first, second], weight: 0};
      item.weight += weight;
      conflicts.set(id, item);
    }
    const contains = (segment, p) => segment.horizontal
      ? p.y === segment.a.y && p.x >= Math.min(segment.a.x, segment.b.x) && p.x <= Math.max(segment.a.x, segment.b.x)
      : p.x === segment.a.x && p.y >= Math.min(segment.a.y, segment.b.y) && p.y <= Math.max(segment.a.y, segment.b.y);
    function candidate(net, point) { candidates.set(`${net}|${point.x}|${point.y}`, {net, point}); }
    for (let i = 0; i < segments.length; i++) for (let j = i + 1; j < segments.length; j++) {
      const a = segments[i], b = segments[j];
      if (a.wire === b.wire) continue;
      if (a.horizontal === b.horizontal) {
        if ((a.horizontal ? a.a.y !== b.a.y : a.a.x !== b.a.x)) continue;
        const axis = a.horizontal ? "x" : "y";
        const low = Math.max(Math.min(a.a[axis], a.b[axis]), Math.min(b.a[axis], b.b[axis]));
        const high = Math.min(Math.max(a.a[axis], a.b[axis]), Math.max(b.a[axis], b.b[axis]));
        if (low > high) continue;
        if (a.net !== b.net) { conflict(a.wire, b.wire, gridSize + high - low); continue; }
        for (const value of [low, high]) candidate(a.net, a.horizontal ? {x: value, y: a.a.y} : {x: a.a.x, y: value});
      } else {
        const h = a.horizontal ? a : b, v = a.horizontal ? b : a;
        const point = {x: v.a.x, y: h.a.y};
        if (!contains(h, point) || !contains(v, point)) continue;
        const interiorH = point.x > Math.min(h.a.x, h.b.x) && point.x < Math.max(h.a.x, h.b.x);
        const interiorV = point.y > Math.min(v.a.y, v.b.y) && point.y < Math.max(v.a.y, v.b.y);
        if (a.net === b.net && !(interiorH && interiorV)) candidate(a.net, point);
        else crossings.push({h, v, point});
      }
    }
    const junctions = [], junctionKeys = new Set();
    for (const {net, point} of candidates.values()) {
      const directions = new Set();
      for (const segment of segments) {
        if (segment.net !== net || !contains(segment, point)) continue;
        if (segment.horizontal) {
          if (Math.min(segment.a.x, segment.b.x) < point.x) directions.add("left");
          if (Math.max(segment.a.x, segment.b.x) > point.x) directions.add("right");
        } else {
          if (Math.min(segment.a.y, segment.b.y) < point.y) directions.add("up");
          if (Math.max(segment.a.y, segment.b.y) > point.y) directions.add("down");
        }
      }
      if (directions.size >= 3) {
        junctions.push({...point, wire: segments.find(segment => segment.net === net && contains(segment, point)).wire});
        junctionKeys.add(`${net}|${point.x}|${point.y}`);
      }
    }
    for (const {h, v, point} of crossings) {
      if (h.net === v.net && junctionKeys.has(`${h.net}|${point.x}|${point.y}`)) continue;
      const margin = 6;
      if (point.x - Math.min(h.a.x, h.b.x) < margin || Math.max(h.a.x, h.b.x) - point.x < margin ||
          point.y - Math.min(v.a.y, v.b.y) < margin || Math.max(v.a.y, v.b.y) - point.y < margin) {
        conflict(h.wire, v.wire);
      } else {
        const id = `${h.wire}:${h.index}`;
        if (!bridges.has(id)) bridges.set(id, []);
        if (!bridgeSources.has(id)) bridgeSources.set(id, []);
        bridges.get(id).push(point.x);
        bridgeSources.get(id).push({x: point.x, wire: v.wire, horizontalWire: h.wire});
      }
    }
    for (const values of bridgeSources.values()) {
      const sorted = values.sort((a, b) => a.x - b.x);
      for (let i = 1; i < sorted.length; i++)
        if (sorted[i].x !== sorted[i - 1].x && sorted[i].x - sorted[i - 1].x < 12)
          conflict(sorted[i].horizontalWire, sorted[i].wire);
    }
    return {junctions, bridges, ambiguous, conflicts: [...conflicts.values()]};
  }

  function create(components, wires, options = {}) {
    let spacing = options.padding === undefined ? clearance : options.padding;
    const gridAligned = components.every(part => onGrid(part.x) && onGrid(part.y));
    for (let i = 0; i < components.length; i++) for (let j = i + 1; j < components.length; j++) {
      const a = components[i], b = components[j];
      const gapX = Math.max(a.x - (b.x + 120), b.x - (a.x + 120), 0);
      const gapY = Math.max(a.y - (b.y + 72), b.y - (a.y + 72), 0);
      const gap = Math.max(gapX, gapY);
      if (options.padding !== undefined) continue;
      if (gridAligned) {
        if (gap < gridSize * 3) spacing = 0;
      } else if (gap > 0) spacing = Math.min(spacing, gap / 3);
      else spacing = Math.min(spacing, 0.001);
    }
    const parts = new Map(components.map(part => [part.id, part]));
    const obstacles = components.map(part => {
      return {id: part.id, left: part.x + 24 - spacing,
        right: part.x + 96 + spacing,
        top: part.y - spacing,
        bottom: part.y + 72 + spacing};
    });
    for (const part of components) {
      const label = options.labels && options.labels[part.id];
      if (!label || !label.width || !label.height) continue;
      obstacles.push({id: `label:${part.id}`, left: Math.floor((part.x + 60 - label.width / 2) / gridSize) * gridSize,
        right: Math.ceil((part.x + 60 + label.width / 2) / gridSize) * gridSize,
        top: Math.floor((part.y + 72) / gridSize) * gridSize,
        bottom: Math.ceil((part.y + 72 + label.height) / gridSize) * gridSize});
    }
    function endpoint(end) {
      const part = parts.get(end.id);
      if (!part) return null;
      const position = port(part, end.port);
      const point = {x: position.x, y: position.y};
      const stubLength = options.padding === undefined && gridAligned ? gridSize : spacing;
      return {point, stub: {x: point.x + position.dx * stubLength, y: point.y + position.dy * stubLength}, id: part.id};
    }
    const endpoints = wires.map(wire => [endpoint(wire.from), endpoint(wire.to)]);
    const cache = new Map();
    let grid;
    // Branch taps add grid coordinates. Preserve the previously occupied lanes
    // when rebuilding at a tap, including any newly inserted intersections.
    const reserved = options.separate && wires.some(w=>w.branch) ? [] : null;
    function reserve({used,xIndex,yIndex,width},a,b) {
      const x=xIndex.get(a.x), y=yIndex.get(a.y);
      const u=xIndex.get(b.x), v=yIndex.get(b.y);
      if (y===v) for (let i=Math.min(x,u);i<=Math.max(x,u);i++) used[y*width+i] |= 1;
      else for (let i=Math.min(y,v);i<=Math.max(y,v);i++) used[i*width+x] |= 2;
    }

    function buildGrid() {
      const xs = new Set(), ys = new Set();
      for (const box of obstacles) {
        xs.add(box.left); xs.add(box.right); ys.add(box.top); ys.add(box.bottom);
      }
      for (const pair of endpoints) for (const end of pair) if (end) {
        xs.add(end.stub.x); ys.add(end.stub.y);
      }
      if (reserved) for (const [a,b] of reserved) { xs.add(a.x); xs.add(b.x); ys.add(a.y); ys.add(b.y); }
      if (options.separate) {
        for (const axis of [xs,ys]) {
          // Keep distant groups sparse instead of allocating an unbounded grid.
          if (Math.max(...axis)-Math.min(...axis)>512*gridSize) {
            for (const v of [...axis]) { axis.add(v-gridSize); axis.add(v+gridSize); }
            continue;
          }
          const last = Math.max(...axis)+gridSize*3;
          for (let v = Math.min(...axis)-gridSize*3; v<=last; v+=gridSize) axis.add(v);
        }
      }
      const x = [...xs].sort((a, b) => a - b), y = [...ys].sort((a, b) => a - b);
      const xIndex = new Map(x.map((v, i) => [v, i])), yIndex = new Map(y.map((v, i) => [v, i]));
      const width = x.length, size = width * y.length;
      const blocked = new Uint8Array(size), horizontal = new Uint8Array(size), vertical = new Uint8Array(size);
      for (const box of obstacles) {
        const left = xIndex.get(box.left), right = xIndex.get(box.right);
        const top = yIndex.get(box.top), bottom = yIndex.get(box.bottom);
        for (let row = top + 1; row < bottom; row++) {
          for (let col = left; col < right; col++) horizontal[row * width + col] = 1;
          for (let col = left + 1; col < right; col++) blocked[row * width + col] = 1;
        }
        for (let col = left + 1; col < right; col++)
          for (let row = top; row < bottom; row++) vertical[row * width + col] = 1;
      }
      const used = new Uint8Array(size);
      if (options.separate) for (const pair of endpoints) for (const end of pair) {
        if (end) used[yIndex.get(end.stub.y)*width + xIndex.get(end.stub.x)] = 3;
      }
      const result={x, y, xIndex, yIndex, width, blocked, horizontal, vertical, used};
      if (reserved) for (const [a,b] of reserved) reserve(result,a,b);
      return result;
    }

    function search(start, end, a, b) {
      if (!grid) grid = buildGrid();
      const {x, y, xIndex, yIndex, width, blocked, horizontal, vertical} = grid;
      const first = yIndex.get(start.y) * width + xIndex.get(start.x);
      const last = yIndex.get(end.y) * width + xIndex.get(end.x);
      if (blocked[first] || blocked[last]) return null;
      const distance = new Float64Array(blocked.length * 3); distance.fill(Infinity);
      const previous = new Int32Array(blocked.length * 3); previous.fill(-1);
      const heap = [];
      function push(id, score, cost) {
        let index = heap.length;
        heap.push({id, score, cost});
        while (index > 0) {
          const parent = Math.floor((index - 1) / 2);
          if (heap[parent].score <= score) break;
          heap[index] = heap[parent]; index = parent;
        }
        heap[index] = {id, score, cost};
      }
      function pop() {
        const result = heap[0], tail = heap.pop();
        if (heap.length) {
          let index = 0;
          while (index * 2 + 1 < heap.length) {
            let child = index * 2 + 1;
            if (child + 1 < heap.length && heap[child + 1].score < heap[child].score) child++;
            if (heap[child].score >= tail.score) break;
            heap[index] = heap[child]; index = child;
          }
          heap[index] = tail;
        }
        return result;
      }
      const initial = first * 3 + 2;
      distance[initial] = 0;
      push(initial, Math.abs(start.x - end.x) + Math.abs(start.y - end.y), 0);
      while (heap.length) {
        const current = pop(), state = current.id, id = Math.floor(state / 3), direction = state % 3;
        if (current.cost !== distance[state]) continue;
        if (id === last) {
          const result = [];
          for (let i = state; i !== -1; i = previous[i]) {
            const point = Math.floor(i / 3);
            result.push({x: x[point % width], y: y[Math.floor(point / width)]});
          }
          return result.reverse();
        }
        const col = id % width, row = Math.floor(id / width);
        const neighbors = [];
        if (col > 0 && !horizontal[id - 1]) neighbors.push(id - 1);
        if (col + 1 < width && !horizontal[id]) neighbors.push(id + 1);
        if (row > 0 && !vertical[id - width]) neighbors.push(id - width);
        if (row + 1 < y.length && !vertical[id]) neighbors.push(id + width);
        for (const next of neighbors) {
          if (blocked[next]) continue;
          const nx = x[next % width], ny = y[Math.floor(next / width)];
          if (id === first && (nx - start.x) * (a.stub.x - a.point.x) +
              (ny - start.y) * (a.stub.y - a.point.y) < 0) continue;
          if (next === last && b.id !== null && (x[col] - end.x) * (b.stub.x - b.point.x) +
              (y[row] - end.y) * (b.stub.y - b.point.y) < 0) continue;
          const nextDirection = Math.floor(next / width) === row ? 0 : 1;
          const nextState = next * 3 + nextDirection;
          // Previously routed lines may be crossed at right angles. Avoid
          // sharing a lane or bending directly on a different line.
          let penalty = 0;
          if (options.separate && id !== first && grid.used[id]) {
            const straight = direction === nextDirection;
            penalty = straight && !(grid.used[id] & (1 << direction)) ? 36 : 100000;
          }
          const cost = current.cost + penalty + Math.abs(nx - x[col]) + Math.abs(ny - y[row]) +
            (direction !== 2 && direction !== nextDirection ? gridSize : 0);
          if (cost >= distance[nextState]) continue;
          distance[nextState] = cost; previous[nextState] = state;
          push(nextState, cost + Math.abs(nx - end.x) + Math.abs(ny - end.y), cost);
        }
      }
      return null;
    }

    function route(index) {
      if (cache.has(index)) return cache.get(index);
      const wire = wires[index];
      if (wire.branch) {
        const parent = route(wire.branch.parent);
        if (!parent) { cache.set(index, null); return null; }
        const point = pointAt(parent, wire.branch.fraction);
        endpoints[index][1] = point ? {point, stub: point, id: null} : null;
        grid = null;
      }
      const [a, b] = endpoints[index];
      if (!a || !b) { cache.set(index, null); return null; }
      if (wire.route && validManual(index, wire.route)) { cache.set(index, wire.route); return wire.route; }
      for (const box of obstacles) {
        if ((box.id !== a.id && intersects(a.point, a.stub, box)) ||
            (box.id !== b.id && intersects(b.point, b.stub, box))) { cache.set(index, null); return null; }
      }
      const clear = points => points.slice(1).every((point, i) =>
        obstacles.every(box => !intersects(points[i], point, box)));
      const directRoutes = [];
      for (const corner of [{x: a.stub.x, y: b.stub.y}, {x: b.stub.x, y: a.stub.y}]) {
        const direct = [a.stub, corner, b.stub];
        if (clear(direct)) {
          const result = simplify([a.point, ...direct, b.point]);
          if (validManual(index, result)) directRoutes.push(result);
        }
      }
      if (!options.separate && directRoutes.length) {
        directRoutes.sort((a, b) => a.length - b.length);
        cache.set(index, directRoutes[0]); return directRoutes[0];
      }
      const path = search(a.stub, b.stub, a, b);
      const result = path ? simplify([a.point, ...path, b.point]) : null;
      const valid = result && validManual(index, result) ? result : null;
      if (valid && options.separate) {
        for (let i=1;i<path.length;i++) {
          reserve(grid,path[i-1],path[i]);
          if (reserved) reserved.push([path[i-1],path[i]]);
        }
      }
      cache.set(index, valid); return valid;
    }
    function validManual(index, points) {
      if (wires[index].branch && endpoints[index][1] && endpoints[index][1].id !== null) {
        const parent = route(wires[index].branch.parent);
        const point = parent && pointAt(parent, wires[index].branch.fraction);
        endpoints[index][1] = point ? {point, stub: point, id: null} : null;
        grid = null;
      }
      const [a, b] = endpoints[index];
      if (!a || !b || !Array.isArray(points) || points.length < 2 || points.length > 200) return false;
      if (points.some(p => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y) ||
          Math.abs(p.x) > 1000000 || Math.abs(p.y) > 1000000)) return false;
      if (points[0].x !== a.point.x || points[0].y !== a.point.y ||
          points.at(-1).x !== b.point.x || points.at(-1).y !== b.point.y) return false;
      for (let i = 1; i < points.length - 1; i++) {
        const before = points[i - 1], point = points[i], after = points[i + 1];
        if ((point.x - before.x) * (after.x - point.x) +
            (point.y - before.y) * (after.y - point.y) < 0) return false;
      }
      const outward = (point, end) => (point.x - end.point.x) * (end.stub.x - end.point.x) +
        (point.y - end.point.y) * (end.stub.y - end.point.y);
      const stubLength = options.padding === undefined && gridAligned ? gridSize : spacing;
      if (outward(points[1], a) < stubLength * stubLength - 1e-9 ||
          (b.id !== null && outward(points.at(-2), b) < stubLength * stubLength - 1e-9)) return false;
      return points.slice(1).every((point, i) => {
        const previous = points[i];
        if ((point.x !== previous.x && point.y !== previous.y) ||
            (point.x === previous.x && point.y === previous.y)) return false;
        return obstacles.every(box => {
          if (i === 0 && box.id === a.id) return !intersects(a.stub, point, box);
          if (i === points.length - 2 && box.id === b.id) return !intersects(previous, b.stub, box);
          return !intersects(previous, point, box);
        });
      });
    }
    return {route, validManual};
  }
  function prepareTutorial(model, {nodes,edges}) {
    const {components,wires} = model;
    // Orient each symbol toward the connectors on the original diagram.
    const directions = new Map();
    for (const [i,edge] of edges.entries()) {
      for (const [end,offset] of [[wires[i].from,0],[wires[i].to,edge[2].length-2]]) {
        const [,,x,y] = nodes.find(n=>n[0]===end.id);
        if (!directions.has(end.id)) directions.set(end.id,[]);
        directions.get(end.id).push([end.port,edge[2][offset]-x,edge[2][offset+1]-y]);
      }
    }
    for (const part of components) {
      let best = -Infinity;
      for (const rotation of [270,0,90,180]) {
        const score = (directions.get(part.id)||[]).reduce((total,[pin,x,y])=>{
          const pos = port({...part,rotation},pin);
          return total + pos.dx*x + pos.dy*y;
        },0);
        if (score>best) {best=score; part.rotation=rotation;}
      }
    }

    // Keep the computed paths as ordinary editable wire routes.
    const router = create(components,wires,{separate:true});
    wires.forEach((wire,i) => {
      const points = router.route(i);
      if (points) wire.route = points;
    });
    return model;
  }
  return {prepareTutorial, create, port, shiftSegment, moveEndpoint, crossings, pointAt, nearest, simplify, snap, onGrid, gridSize};
})();
