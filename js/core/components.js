// M2 소자 정의 레지스트리 (DOM 의존 없음)
// 소자 타입마다 정의 객체 하나:
//   { type, label, symbol, group, width, height, inputs, outputs, defaultProps,
//     evaluate(inp, comp) → 출력값 객체, draw(ctx, comp, theme), onEdge(inp, state)(플립플롭만) }
// 포트 좌표(x, y)는 소자 왼쪽 위 모서리 기준(px)
// draw는 Canvas 2D 컨텍스트를 인자로 받기만 하므로 이 파일은 DOM 없이도 불러올 수 있음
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

  // ================= 그리기 도우미 =================
  // theme: { body, stroke, text, muted, high, low, ledOff } (renderer.js가 넘겨 줌)

  function line(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // 입력·출력 포트에서 기호 몸체까지 짧은 선
  function stubs(ctx, comp, def, inEnd, outStart, th) {
    ctx.strokeStyle = th.stroke;
    ctx.lineWidth = 2;
    def.inputs.forEach(function (p) { line(ctx, comp.x + p.x, comp.y + p.y, comp.x + inEnd, comp.y + p.y); });
    def.outputs.forEach(function (p) { line(ctx, comp.x + outStart, comp.y + p.y, comp.x + p.x, comp.y + p.y); });
  }

  function fillStroke(ctx, th) {
    ctx.fillStyle = th.body;
    ctx.fill();
    ctx.strokeStyle = th.stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 부정(NOT) 표시 원
  function bubble(ctx, cx, cy, th) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    fillStroke(ctx, th);
  }

  // 기호 안의 작은 이름 (처음 배우는 사람을 위해)
  function caption(ctx, s, x, y, th) {
    ctx.fillStyle = th.muted;
    ctx.font = '9px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }

  // 입력/출력 라벨 (소자 위쪽)
  function topLabel(ctx, comp, def, th) {
    if (!comp.props || !comp.props.label) return;
    ctx.fillStyle = th.text;
    ctx.font = 'bold 12px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(comp.props.label, comp.x + def.width / 2, comp.y - 3);
  }

  // AND 몸체: 왼쪽은 평평, 오른쪽은 반원. 오른쪽 끝 x 반환
  function andBody(ctx, x, y) {
    var left = x + 8;
    ctx.beginPath();
    ctx.moveTo(left, y + 2);
    ctx.lineTo(left + 16, y + 2);
    ctx.arc(left + 16, y + 20, 18, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(left, y + 38);
    ctx.closePath();
    return left + 34;
  }

  // OR 몸체: 오목한 뒤쪽과 뾰족한 앞쪽. left = 뒤쪽 시작 x. 오른쪽 끝 x 반환
  function orBody(ctx, left, y, len) {
    ctx.beginPath();
    ctx.moveTo(left, y + 2);
    ctx.quadraticCurveTo(left + len * 0.6, y + 2, left + len, y + 20);
    ctx.quadraticCurveTo(left + len * 0.6, y + 38, left, y + 38);
    ctx.quadraticCurveTo(left + 10, y + 20, left, y + 2);
    ctx.closePath();
    return left + len;
  }

  // XOR의 뒤쪽 곡선 하나 더
  function xorBack(ctx, left, y, th) {
    ctx.beginPath();
    ctx.moveTo(left, y + 2);
    ctx.quadraticCurveTo(left + 10, y + 20, left, y + 38);
    ctx.strokeStyle = th.stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 게이트 종류별 그리기: shape(and/or/xor/not) + 부정 여부
  function gateDrawer(shape, negate, name) {
    return function (ctx, comp, th) {
      var def = registry[comp.type];
      var x = comp.x, y = comp.y, tip, mid;
      if (shape === 'and') {
        stubs(ctx, comp, def, 8, 42, th);
        tip = andBody(ctx, x, y);
        mid = x + 24;
      } else if (shape === 'or') {
        stubs(ctx, comp, def, 12, 44, th);
        tip = orBody(ctx, x + 8, y, 36);
        mid = x + 25;
      } else if (shape === 'xor') {
        stubs(ctx, comp, def, 9, 46, th);
        tip = orBody(ctx, x + 13, y, 33);
        mid = x + 31;
      } else { // not: 삼각형
        stubs(ctx, comp, def, 10, 42, th);
        ctx.beginPath();
        ctx.moveTo(x + 10, y + 6);
        ctx.lineTo(x + 42, y + 20);
        ctx.lineTo(x + 10, y + 34);
        ctx.closePath();
        tip = x + 42;
        mid = x + 21;
      }
      fillStroke(ctx, th);
      if (shape === 'xor') xorBack(ctx, x + 7, y, th);
      if (negate) bubble(ctx, tip + 4, y + 20, th);
      caption(ctx, name, mid, y + 20, th);
    };
  }

  // ================= 입력/출력 =================
  define({
    type: 'INPUT', label: '입력 스위치', symbol: 'IN', group: 'io',
    width: 40, height: 40,
    inputs: [],
    outputs: [{ name: 'out', x: 40, y: 20 }],
    defaultProps: { label: '', value: 0 },
    evaluate: function (inp, comp) {
      return { out: comp.props.value ? 1 : 0 };
    },
    draw: function (ctx, comp, th) {
      var on = comp.props.value ? 1 : 0;
      ctx.beginPath();
      ctx.rect(comp.x + 4, comp.y + 4, 32, 32);
      ctx.fillStyle = on ? th.high : th.body;
      ctx.fill();
      ctx.strokeStyle = th.stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = on ? th.body : th.text;
      ctx.font = 'bold 18px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(on), comp.x + 20, comp.y + 21);
      line(ctx, comp.x + 36, comp.y + 20, comp.x + 40, comp.y + 20);
      topLabel(ctx, comp, registry[comp.type], th);
    }
  });
  define({
    type: 'OUTPUT', label: '출력 LED', symbol: 'OUT', group: 'io',
    width: 40, height: 40,
    inputs: [{ name: 'in', x: 0, y: 20 }],
    outputs: [],
    defaultProps: { label: '' },
    evaluate: function () { return {}; },
    draw: function (ctx, comp, th) {
      var on = comp.state && comp.state.inputs && comp.state.inputs['in'] ? 1 : 0;
      line(ctx, comp.x, comp.y + 20, comp.x + 6, comp.y + 20);
      ctx.beginPath();
      ctx.arc(comp.x + 22, comp.y + 20, 15, 0, Math.PI * 2);
      ctx.fillStyle = on ? th.high : th.ledOff;
      ctx.fill();
      ctx.strokeStyle = th.stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = on ? th.body : th.text;
      ctx.font = 'bold 16px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(on), comp.x + 22, comp.y + 21);
      topLabel(ctx, comp, registry[comp.type], th);
    }
  });
  define({
    type: 'CLOCK', label: '클록', symbol: 'CLK', group: 'io',
    width: 40, height: 40,
    inputs: [],
    outputs: [{ name: 'out', x: 40, y: 20 }],
    defaultProps: { period: 1000 },
    // 클록 값은 엔진이 comp.state.level에 둠 (저장하지 않음)
    evaluate: function (inp, comp) {
      return { out: comp.state && comp.state.level ? 1 : 0 };
    },
    draw: function (ctx, comp, th) {
      var x = comp.x, y = comp.y;
      var on = comp.state && comp.state.level ? 1 : 0;
      ctx.beginPath();
      ctx.rect(x + 4, y + 4, 32, 32);
      fillStroke(ctx, th);
      // 사각파 모양
      ctx.beginPath();
      ctx.moveTo(x + 9, y + 26);
      ctx.lineTo(x + 15, y + 26);
      ctx.lineTo(x + 15, y + 14);
      ctx.lineTo(x + 23, y + 14);
      ctx.lineTo(x + 23, y + 26);
      ctx.lineTo(x + 31, y + 26);
      ctx.strokeStyle = on ? th.high : th.muted;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = th.stroke;
      line(ctx, x + 36, y + 20, x + 40, y + 20);
      caption(ctx, 'CLK', x + 20, y + 9, th);
    }
  });

  // ================= 게이트 7종 (2입력 고정, NOT은 1입력) =================
  var GATES = {
    AND:  { shape: 'and', negate: false, fn: function (a, b) { return a & b; } },
    OR:   { shape: 'or',  negate: false, fn: function (a, b) { return a | b; } },
    NAND: { shape: 'and', negate: true,  fn: function (a, b) { return 1 - (a & b); } },
    NOR:  { shape: 'or',  negate: true,  fn: function (a, b) { return 1 - (a | b); } },
    XOR:  { shape: 'xor', negate: false, fn: function (a, b) { return a ^ b; } },
    XNOR: { shape: 'xor', negate: true,  fn: function (a, b) { return 1 - (a ^ b); } }
  };
  ['AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR'].forEach(function (t) {
    var g = GATES[t];
    define({
      type: t, label: t, symbol: t, group: 'gate',
      width: 60, height: 40,
      inputs: [{ name: 'in0', x: 0, y: 10 }, { name: 'in1', x: 0, y: 30 }],
      outputs: [{ name: 'out', x: 60, y: 20 }],
      defaultProps: {},
      logic: g.fn,  // 진리표 테스트에서 직접 확인할 수 있게 노출
      evaluate: function (inp) { return { out: g.fn(inp.in0, inp.in1) }; },
      draw: gateDrawer(g.shape, g.negate, t)
    });
  });
  define({
    type: 'NOT', label: 'NOT', symbol: 'NOT', group: 'gate',
    width: 60, height: 40,
    inputs: [{ name: 'in0', x: 0, y: 20 }],
    outputs: [{ name: 'out', x: 60, y: 20 }],
    defaultProps: {},
    evaluate: function (inp) { return { out: 1 - inp.in0 }; },
    draw: gateDrawer('not', true, 'NOT')
  });

  // ================= 플립플롭 =================
  // evaluate는 저장된 상태 q만 내보냄. 상태 변경은 상승 에지에서 엔진이 onEdge를 호출해서 함
  function ffEvaluate(inp, comp) {
    var q = comp.state && comp.state.q ? 1 : 0;
    return { Q: q, Qn: 1 - q };
  }

  // 사각형 + 핀 이름 + 클록 삼각형
  function ffDrawer(title) {
    return function (ctx, comp, th) {
      var def = registry[comp.type];
      var x = comp.x, y = comp.y;
      stubs(ctx, comp, def, 10, 50, th);
      ctx.beginPath();
      ctx.rect(x + 10, y + 4, 40, def.height - 8);
      fillStroke(ctx, th);
      ctx.fillStyle = th.text;
      ctx.font = '10px "Malgun Gothic", sans-serif';
      ctx.textBaseline = 'middle';
      def.inputs.forEach(function (p) {
        if (p.name === 'CLK') {
          ctx.beginPath(); // 상승 에지 표시 삼각형
          ctx.moveTo(x + 10, y + p.y - 5);
          ctx.lineTo(x + 17, y + p.y);
          ctx.lineTo(x + 10, y + p.y + 5);
          ctx.strokeStyle = th.stroke;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          return;
        }
        ctx.textAlign = 'left';
        ctx.fillText(p.name, x + 14, y + p.y);
      });
      def.outputs.forEach(function (p) {
        ctx.textAlign = 'right';
        ctx.fillText(p.name === 'Qn' ? 'Q̅' : p.name, x + 46, y + p.y);
      });
      caption(ctx, title, x + 31, y + def.height / 2, th);
    };
  }

  define({
    type: 'D_FF', label: 'D 플립플롭', symbol: 'D FF', group: 'ff',
    width: 60, height: 60,
    inputs: [{ name: 'D', x: 0, y: 20 }, { name: 'CLK', x: 0, y: 40 }],
    outputs: [{ name: 'Q', x: 60, y: 20 }, { name: 'Qn', x: 60, y: 40 }],
    defaultProps: {},
    clocked: true,
    evaluate: ffEvaluate,
    // 상승 에지: Q ← D
    onEdge: function (inp, state) { state.q = inp.D; },
    draw: ffDrawer('D-FF')
  });
  define({
    type: 'JK_FF', label: 'JK 플립플롭', symbol: 'JK FF', group: 'ff',
    width: 60, height: 80,
    inputs: [{ name: 'J', x: 0, y: 20 }, { name: 'K', x: 0, y: 60 }, { name: 'CLK', x: 0, y: 40 }],
    outputs: [{ name: 'Q', x: 60, y: 20 }, { name: 'Qn', x: 60, y: 60 }],
    defaultProps: {},
    clocked: true,
    evaluate: ffEvaluate,
    // 상승 에지: J K = 00 유지, 01 리셋, 10 셋, 11 토글
    onEdge: function (inp, state) {
      if (inp.J && inp.K) state.q = 1 - state.q;
      else if (inp.J) state.q = 1;
      else if (inp.K) state.q = 0;
    },
    draw: ffDrawer('JK-FF')
  });

  LS.GRID = GRID;
  LS.components = { define: define, get: get, list: list, portPosition: portPosition };
})(window.LogicSim);
