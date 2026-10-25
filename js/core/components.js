// M2 소자 정의 레지스트리 (DOM 의존 없음)
// 소자 타입마다 정의 객체 하나: { type, label, symbol, group, width, height, inputs, outputs, defaultProps }
// 포트 좌표(x, y)는 소자 왼쪽 위 모서리 기준(px)
// evaluate(게이트 논리)와 draw(ANSI 기호)는 44주차(M2)에 추가
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var GRID = 20;
  var registry = {};
  var order = [];

  function define(def) {
    registry[def.type] = def;
    order.push(def.type);
  }

  function get(type) {
    return registry[type];
  }

  // 팔레트 표시 순서대로 정의 목록 반환
  function list() {
    return order.map(function (t) { return registry[t]; });
  }

  // 포트의 절대 좌표 (소자 위치 + 포트 오프셋)
  function portPosition(comp, portName) {
    var def = registry[comp.type];
    var ports = def.inputs.concat(def.outputs);
    for (var i = 0; i < ports.length; i++) {
      if (ports[i].name === portName) {
        return { x: comp.x + ports[i].x, y: comp.y + ports[i].y };
      }
    }
    return null;
  }

  // ---- 입력/출력 ----
  define({
    type: 'INPUT', label: '입력 스위치', symbol: 'IN', group: 'io',
    width: 40, height: 40,
    inputs: [],
    outputs: [{ name: 'out', x: 40, y: 20 }],
    defaultProps: { label: '', value: 0 }
  });
  define({
    type: 'OUTPUT', label: '출력 LED', symbol: 'OUT', group: 'io',
    width: 40, height: 40,
    inputs: [{ name: 'in', x: 0, y: 20 }],
    outputs: [],
    defaultProps: { label: '' }
  });
  define({
    type: 'CLOCK', label: '클록', symbol: 'CLK', group: 'io',
    width: 40, height: 40,
    inputs: [],
    outputs: [{ name: 'out', x: 40, y: 20 }],
    defaultProps: { period: 500 }
  });

  // ---- 게이트 7종 (2입력 고정, NOT은 1입력) ----
  ['AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR'].forEach(function (t) {
    define({
      type: t, label: t, symbol: t, group: 'gate',
      width: 60, height: 40,
      inputs: [{ name: 'in0', x: 0, y: 10 }, { name: 'in1', x: 0, y: 30 }],
      outputs: [{ name: 'out', x: 60, y: 20 }],
      defaultProps: {}
    });
  });
  define({
    type: 'NOT', label: 'NOT', symbol: 'NOT', group: 'gate',
    width: 60, height: 40,
    inputs: [{ name: 'in0', x: 0, y: 20 }],
    outputs: [{ name: 'out', x: 60, y: 20 }],
    defaultProps: {}
  });

  // ---- 플립플롭 ----
  define({
    type: 'D_FF', label: 'D 플립플롭', symbol: 'D FF', group: 'ff',
    width: 60, height: 60,
    inputs: [{ name: 'D', x: 0, y: 20 }, { name: 'CLK', x: 0, y: 40 }],
    outputs: [{ name: 'Q', x: 60, y: 20 }, { name: 'Qn', x: 60, y: 40 }],
    defaultProps: {}
  });
  define({
    type: 'JK_FF', label: 'JK 플립플롭', symbol: 'JK FF', group: 'ff',
    width: 60, height: 80,
    inputs: [{ name: 'J', x: 0, y: 20 }, { name: 'K', x: 0, y: 60 }, { name: 'CLK', x: 0, y: 40 }],
    outputs: [{ name: 'Q', x: 60, y: 20 }, { name: 'Qn', x: 60, y: 60 }],
    defaultProps: {}
  });

  LS.GRID = GRID;
  LS.components = { define: define, get: get, list: list, portPosition: portPosition };
})(window.LogicSim);
