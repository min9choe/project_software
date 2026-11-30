// 회로 모델: 소자·연결선 추가·이동·삭제, 연결 규칙, 클릭 판정 (DOM 의존 없음)
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var PORT_HIT = 7;   // 포트 클릭 판정 반경(px)
  var WIRE_HIT = 5;   // 연결선 클릭 판정 거리(px)

  function createCircuit() {
    return { version: 1, components: [], wires: [] };
  }

  // 좌표를 가장 가까운 그리드 점에 맞춤
  function snap(v) {
    return Math.round(v / LS.GRID) * LS.GRID;
  }

  // 기존 id 중 가장 큰 번호 + 1 (예: c1, c2 → c3)
  function newId(list, prefix) {
    var max = 0;
    list.forEach(function (item) {
      var n = parseInt(item.id.slice(prefix.length), 10);
      if (n > max) max = n;
    });
    return prefix + (max + 1);
  }

  // 입력은 A, B, C…, 출력은 Y, Y1, Y2… 중 아직 안 쓴 라벨
  function nextLabel(circuit, type) {
    var used = {};
    circuit.components.forEach(function (c) {
      if (c.props && c.props.label) used[c.props.label] = true;
    });
    if (type === 'INPUT') {
      for (var i = 0; i < 26; i++) {
        var ch = String.fromCharCode(65 + i);
        if (!used[ch]) return ch;
      }
      return 'X';
    }
    if (type === 'OUTPUT') {
      if (!used.Y) return 'Y';
      for (var n = 1; ; n++) {
        if (!used['Y' + n]) return 'Y' + n;
      }
    }
    return '';
  }

  function addComponent(circuit, type, x, y) {
    var def = LS.components.get(type);
    if (!def) throw new Error('알 수 없는 소자 타입: ' + type);
    var props = JSON.parse(JSON.stringify(def.defaultProps));
    if ('label' in props) props.label = nextLabel(circuit, type);
    var comp = { id: newId(circuit.components, 'c'), type: type, x: snap(x), y: snap(y), props: props };
    circuit.components.push(comp);
    return comp;
  }

  function findComponent(circuit, id) {
    for (var i = 0; i < circuit.components.length; i++) {
      if (circuit.components[i].id === id) return circuit.components[i];
    }
    return null;
  }

  function moveComponent(circuit, id, x, y) {
    var comp = findComponent(circuit, id);
    if (!comp) return null;
    comp.x = snap(x);
    comp.y = snap(y);
    return comp;
  }

  // 소자를 지우면 그 소자에 연결된 연결선도 함께 지움. 지운 연결선 개수 반환
  function removeComponent(circuit, id) {
    circuit.components = circuit.components.filter(function (c) { return c.id !== id; });
    var before = circuit.wires.length;
    circuit.wires = circuit.wires.filter(function (w) {
      return w.from.comp !== id && w.to.comp !== id;
    });
    return before - circuit.wires.length;
  }

  // (x, y) 위치의 소자. 겹치면 나중에 그려진(배열 뒤쪽) 소자가 우선
  function hitTestComponent(circuit, x, y) {
    for (var i = circuit.components.length - 1; i >= 0; i--) {
      var c = circuit.components[i];
      var def = LS.components.get(c.type);
      if (x >= c.x && x <= c.x + def.width && y >= c.y && y <= c.y + def.height) return c;
    }
    return null;
  }

  // 선택한 소자를 배열 맨 뒤로 옮겨 맨 위에 그려지게 함
  function bringToFront(circuit, id) {
    var comp = findComponent(circuit, id);
    if (!comp) return;
    circuit.components = circuit.components.filter(function (c) { return c.id !== id; });
    circuit.components.push(comp);
  }

  // ================= M3 배선 =================

  // 포트가 입력이면 'in', 출력이면 'out', 없으면 null
  function portDir(comp, portName) {
    var def = LS.components.get(comp.type);
    if (!def) return null;
    var i;
    for (i = 0; i < def.inputs.length; i++) if (def.inputs[i].name === portName) return 'in';
    for (i = 0; i < def.outputs.length; i++) if (def.outputs[i].name === portName) return 'out';
    return null;
  }

  // 연결 규칙 검사. 문제가 없으면 null, 있으면 오류 문구
  //  - from은 출력 포트, to는 입력 포트여야 함 (출력끼리, 입력끼리 연결 금지)
  function checkWire(circuit, from, to) {
    var a = findComponent(circuit, from.comp);
    var b = findComponent(circuit, to.comp);
    if (!a || !b) return '없는 소자입니다';
    var da = portDir(a, from.port), db = portDir(b, to.port);
    if (!da || !db) return '없는 포트입니다';
    if (da === 'in' && db === 'in') return '입력끼리는 연결할 수 없습니다';
    if (da === 'out' && db === 'out') return '출력끼리는 연결할 수 없습니다';
    if (da !== 'out') return '출력 포트에서 입력 포트로 연결해야 합니다';
    return null;
  }

  // 입력 포트에 들어오는 연결선 (없으면 null)
  function wireInto(circuit, compId, port) {
    for (var i = 0; i < circuit.wires.length; i++) {
      var w = circuit.wires[i];
      if (w.to.comp === compId && w.to.port === port) return w;
    }
    return null;
  }

  // 연결선 추가. 입력 포트에는 하나만 들어오므로 기존 연결선은 교체함
  // 출력 포트는 여러 곳에 연결 가능(fan-out). 규칙 위반이면 오류를 던짐
  function addWire(circuit, from, to) {
    var err = checkWire(circuit, from, to);
    if (err) throw new Error(err);
    var old = wireInto(circuit, to.comp, to.port);
    if (old) removeWire(circuit, old.id);
    var w = {
      id: newId(circuit.wires, 'w'),
      from: { comp: from.comp, port: from.port },
      to: { comp: to.comp, port: to.port }
    };
    circuit.wires.push(w);
    return w;
  }

  // 사용자가 입력 포트부터 눌렀을 수도 있으므로 방향을 맞춰서 연결
  function connectPorts(circuit, p1, p2) {
    var c1 = findComponent(circuit, p1.comp);
    if (c1 && portDir(c1, p1.port) === 'in') return addWire(circuit, p2, p1);
    return addWire(circuit, p1, p2);
  }

  function findWire(circuit, id) {
    for (var i = 0; i < circuit.wires.length; i++) {
      if (circuit.wires[i].id === id) return circuit.wires[i];
    }
    return null;
  }

  function removeWire(circuit, id) {
    var before = circuit.wires.length;
    circuit.wires = circuit.wires.filter(function (w) { return w.id !== id; });
    return before !== circuit.wires.length;
  }

  // 두 점 사이 직교 경로(꺾은선)의 점 목록
  //  - 정방향(끝점이 오른쪽): 수평 → 수직 → 수평
  //    수직 구간은 도착 입력 포트 앞 (20 + 20×lane)px에 둠. lane = 입력 포트 순번
  //    → 같은 게이트의 in0, in1로 가는 선이 서로 겹치지 않음
  //  - 역방향(되먹임 선): 출력에서 오른쪽으로 (10 + 10×lane)px 나간 뒤 돌아서
  //    입력 왼쪽 (10 + 20×lane)px에서 들어감
  function wirePath(p1, p2, lane) {
    if (p1.y === p2.y && p2.x >= p1.x) return [p1, p2];
    if (p2.x >= p1.x + 20) {
      var mx = p2.x - 20 - 20 * (lane || 0);
      if (mx < p1.x + 10) mx = Math.round((p1.x + p2.x) / 2 / 10) * 10; // 간격이 좁으면 가운데
      return [p1, { x: mx, y: p1.y }, { x: mx, y: p2.y }, p2];
    }
    var my = Math.round((p1.y + p2.y) / 2 / 10) * 10;
    if (Math.abs(p1.y - p2.y) < 40) my = Math.max(p1.y, p2.y) + 40; // 높이가 비슷하면 소자 아래로 돌아감
    var sx = p1.x + 10 + 10 * (lane || 0);
    var ex = p2.x - 10 - 20 * (lane || 0);
    return [
      p1, { x: sx, y: p1.y }, { x: sx, y: my },
      { x: ex, y: my }, { x: ex, y: p2.y }, p2
    ];
  }

  // 연결선의 화면 경로
  function wirePoints(circuit, w) {
    var a = findComponent(circuit, w.from.comp);
    var b = findComponent(circuit, w.to.comp);
    if (!a || !b) return [];
    var lane = 0;
    LS.components.get(b.type).inputs.forEach(function (p, i) { if (p.name === w.to.port) lane = i; });
    return wirePath(LS.components.portPosition(a, w.from.port), LS.components.portPosition(b, w.to.port), lane);
  }

  // 점과 선분 사이 거리
  function distToSegment(px, py, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var len2 = dx * dx + dy * dy;
    var t = len2 === 0 ? 0 : ((px - a.x) * dx + (py - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    var cx = a.x + t * dx, cy = a.y + t * dy;
    return Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
  }

  // (x, y) 가까이 지나가는 연결선. 나중에 그린 것 우선
  function hitTestWire(circuit, x, y) {
    for (var i = circuit.wires.length - 1; i >= 0; i--) {
      var pts = wirePoints(circuit, circuit.wires[i]);
      for (var k = 0; k + 1 < pts.length; k++) {
        if (distToSegment(x, y, pts[k], pts[k + 1]) <= WIRE_HIT) return circuit.wires[i];
      }
    }
    return null;
  }

  // (x, y) 가까이 있는 포트: { comp, port, dir } 또는 null
  function hitTestPort(circuit, x, y) {
    for (var i = circuit.components.length - 1; i >= 0; i--) {
      var c = circuit.components[i];
      var def = LS.components.get(c.type);
      var ports = def.inputs.map(function (p) { return { p: p, dir: 'in' }; })
        .concat(def.outputs.map(function (p) { return { p: p, dir: 'out' }; }));
      for (var k = 0; k < ports.length; k++) {
        var px = c.x + ports[k].p.x, py = c.y + ports[k].p.y;
        if (Math.abs(x - px) <= PORT_HIT && Math.abs(y - py) <= PORT_HIT) {
          return { comp: c.id, port: ports[k].p.name, dir: ports[k].dir };
        }
      }
    }
    return null;
  }

  LS.circuit = {
    createCircuit: createCircuit,
    snap: snap,
    nextLabel: nextLabel,
    addComponent: addComponent,
    findComponent: findComponent,
    moveComponent: moveComponent,
    removeComponent: removeComponent,
    hitTestComponent: hitTestComponent,
    bringToFront: bringToFront,
    portDir: portDir,
    checkWire: checkWire,
    wireInto: wireInto,
    addWire: addWire,
    connectPorts: connectPorts,
    findWire: findWire,
    removeWire: removeWire,
    wirePath: wirePath,
    wirePoints: wirePoints,
    hitTestWire: hitTestWire,
    hitTestPort: hitTestPort
  };
})(window.LogicSim);
