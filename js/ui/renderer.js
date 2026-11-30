// Canvas 그리기: 그리드, 소자, 선택 표시
// 소자 기호는 components.js의 def.draw가 그림. 연결선과 신호 색상은 45주차(M3)에 추가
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
    ledOff: '#E3E6EA'    // 꺼진 LED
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

  // 포트: 연결 전에는 빈 원
  function drawPort(ctx, x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = COLOR.body;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = COLOR.stroke;
    ctx.stroke();
  }

  // 임시 기호: 사각형 + 이름 (M2에서 def.draw로 교체)
  function drawBox(ctx, comp, def) {
    ctx.fillStyle = COLOR.body;
    ctx.strokeStyle = COLOR.stroke;
    ctx.lineWidth = 2;
    ctx.fillRect(comp.x, comp.y, def.width, def.height);
    ctx.strokeRect(comp.x, comp.y, def.width, def.height);

    var name = (comp.props && comp.props.label) ? comp.props.label : def.symbol;
    ctx.fillStyle = COLOR.text;
    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, comp.x + def.width / 2, comp.y + def.height / 2);
  }

  function drawComponent(ctx, comp, selected) {
    var def = LS.components.get(comp.type);
    ctx.save();
    if (def.draw) def.draw(ctx, comp, COLOR);
    else drawBox(ctx, comp, def);
    ctx.restore();

    def.inputs.concat(def.outputs).forEach(function (p) {
      drawPort(ctx, comp.x + p.x, comp.y + p.y);
    });

    if (selected) {
      ctx.save();
      ctx.strokeStyle = COLOR.select;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(comp.x - 6, comp.y - 6, def.width + 12, def.height + 12);
      ctx.restore();
    }
  }

  // view: { width, height, selectedId }
  function render(ctx, circuit, view) {
    drawGrid(ctx, view.width, view.height);
    circuit.components.forEach(function (c) {
      drawComponent(ctx, c, c.id === view.selectedId);
    });
  }

  LS.renderer = { render: render, COLOR: COLOR };
})(window.LogicSim);
