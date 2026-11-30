// Canvas 그리기: 그리드, 연결선(신호 색상), 소자, 포트, 0/1 값, 선택 표시
// 소자 기호는 components.js의 def.draw가 그림
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var COLOR = {
    bg: '#FAFAF8',
    grid: '#E3E6EA',
    gridMajor: '#D0D5DB',
    body: '#FFFFFF',
    stroke: '#13202E',
    text: '#13202E',
    muted: '#4A5563',
    select: '#E8833A',
    high: '#E8833A',     // HIGH(1) 신호
    low: '#8A94A0',      // LOW(0) 신호
    ledOff: '#E3E6EA',   // 꺼진 LED
    valueHigh: '#B85A1C' // 밝은 배경 위 1 글자
  };

  function drawGrid(ctx, w, h) {
    var g = LS.GRID;
    ctx.fillStyle = COLOR.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    for (var x = 0; x <= w; x += g) {
      ctx.strokeStyle = (x % (g * 5) === 0) ? COLOR.gridMajor : COLOR.grid;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (var y = 0; y <= h; y += g) {
      ctx.strokeStyle = (y % (g * 5) === 0) ? COLOR.gridMajor : COLOR.grid;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
  }

  // 소자 출력 포트의 현재 값 (엔진이 comp.state.outputs에 둠)
  function outValue(comp, port) {
    return comp && comp.state && comp.state.outputs && comp.state.outputs[port] ? 1 : 0;
  }

  function polyline(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }

  // 연결선: HIGH는 주황 굵은 선, LOW는 회색 선
  function drawWire(ctx, circuit, w, selected) {
    var pts = LS.circuit.wirePoints(circuit, w);
    if (pts.length < 2) return;
    var v = outValue(LS.circuit.findComponent(circuit, w.from.comp), w.from.port);
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (selected) { // 선택 표시: 진한 테두리를 아래에 깔기
      ctx.strokeStyle = COLOR.stroke;
      ctx.lineWidth = 7;
      polyline(ctx, pts);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5;
      polyline(ctx, pts);
    }
    ctx.strokeStyle = v ? COLOR.high : COLOR.low;
    ctx.lineWidth = v ? 3 : 2;
    polyline(ctx, pts);
    ctx.restore();
  }

  // 포트: 연결 안 된 입력은 빈 원, 나머지는 신호 색으로 채운 원
  function drawPort(ctx, x, y, filled, v, hover) {
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = filled ? (v ? COLOR.high : COLOR.low) : COLOR.body;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = COLOR.stroke;
    ctx.stroke();
    if (hover) {
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.strokeStyle = COLOR.select;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // 포트 옆 0/1 글자 (색만으로 구분하지 않도록)
  function drawValue(ctx, x, y, v, side) {
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.textBaseline = 'bottom';
    ctx.textAlign = side === 'in' ? 'right' : 'left';
    ctx.fillStyle = v ? COLOR.valueHigh : COLOR.muted;
    ctx.fillText(String(v), side === 'in' ? x - 4 : x + 4, y - 3);
  }

  // 임시 기호: def.draw가 없는 소자용 사각형 + 이름
  function drawBox(ctx, comp, def) {
    ctx.fillStyle = COLOR.body;
    ctx.strokeStyle = COLOR.stroke;
    ctx.lineWidth = 2;
    ctx.fillRect(comp.x, comp.y, def.width, def.height);
    ctx.strokeRect(comp.x, comp.y, def.width, def.height);
    ctx.fillStyle = COLOR.text;
    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.symbol, comp.x + def.width / 2, comp.y + def.height / 2);
  }

  function drawComponent(ctx, circuit, comp, view) {
    var def = LS.components.get(comp.type);
    ctx.save();
    if (def.draw) def.draw(ctx, comp, COLOR);
    else drawBox(ctx, comp, def);
    ctx.restore();

    var hp = view.hoverPort;
    def.inputs.forEach(function (p) {
      var x = comp.x + p.x, y = comp.y + p.y;
      var w = LS.circuit.wireInto(circuit, comp.id, p.name);
      var v = comp.state && comp.state.inputs && comp.state.inputs[p.name] ? 1 : 0;
      drawPort(ctx, x, y, !!w, v, hp && hp.comp === comp.id && hp.port === p.name);
      if (view.showValues && w) drawValue(ctx, x, y, v, 'in');
    });
    def.outputs.forEach(function (p) {
      var x = comp.x + p.x, y = comp.y + p.y;
      var v = outValue(comp, p.name);
      drawPort(ctx, x, y, true, v, hp && hp.comp === comp.id && hp.port === p.name);
      if (view.showValues) drawValue(ctx, x, y, v, 'out');
    });

    if (comp.id === view.selectedId) {
      ctx.save();
      ctx.strokeStyle = COLOR.select;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(comp.x - 6, comp.y - 6, def.width + 12, def.height + 12);
      ctx.restore();
    }
  }

  // 배선 중인 임시 선 (점선)
  function drawRubberBand(ctx, circuit, wiring) {
    var c = LS.circuit.findComponent(circuit, wiring.from.comp);
    if (!c) return;
    var p = LS.components.portPosition(c, wiring.from.port);
    var pts = wiring.from.dir === 'out'
      ? LS.circuit.wirePath(p, { x: wiring.x, y: wiring.y })
      : LS.circuit.wirePath({ x: wiring.x, y: wiring.y }, p);
    ctx.save();
    ctx.strokeStyle = COLOR.select;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    polyline(ctx, pts);
    ctx.restore();
  }

  // view: { width, height, selectedId, selectedWireId, showValues, hoverPort, wiring }
  function render(ctx, circuit, view) {
    drawGrid(ctx, view.width, view.height);
    circuit.wires.forEach(function (w) {
      drawWire(ctx, circuit, w, w.id === view.selectedWireId);
    });
    circuit.components.forEach(function (c) {
      drawComponent(ctx, circuit, c, view);
    });
    if (view.wiring) drawRubberBand(ctx, circuit, view.wiring);
  }

  LS.renderer = { render: render, COLOR: COLOR };
})(window.LogicSim);
