// 회로 모델: 소자 추가·이동·삭제 (DOM 의존 없음)
// 연결선 추가와 연결 규칙은 45주차(M3)에 추가
window.LogicSim = window.LogicSim || {};

(function (LS) {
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

  LS.circuit = {
    createCircuit: createCircuit,
    snap: snap,
    nextLabel: nextLabel,
    addComponent: addComponent,
    findComponent: findComponent,
    moveComponent: moveComponent,
    removeComponent: removeComponent,
    hitTestComponent: hitTestComponent,
    bringToFront: bringToFront
  };
})(window.LogicSim);
