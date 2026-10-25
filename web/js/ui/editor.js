// M1 편집기: 마우스/키보드 처리 (배치, 선택, 드래그 이동, 삭제)
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var DRAG_THRESHOLD = 3; // 이 거리(px)보다 적게 움직이면 클릭으로 봄
  var drag = null;        // { id, dx, dy, startX, startY, moved }

  // 마우스 이벤트 좌표 → 캔버스 좌표
  function canvasPoint(canvas, e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  // 소자가 작업 영역 밖으로 나가지 않게 위치를 제한
  function clampPosition(app, type, x, y) {
    var def = LS.components.get(type);
    var g = LS.GRID;
    var maxX = Math.max(0, Math.floor((app.width - def.width) / g) * g);
    var maxY = Math.max(0, Math.floor((app.height - def.height) / g) * g);
    return { x: Math.min(Math.max(0, x), maxX), y: Math.min(Math.max(0, y), maxY) };
  }

  // (x, y)에 소자를 놓고 선택. 같은 자리에 이미 있으면 대각선으로 비켜 놓음
  function placeComponent(app, type, x, y) {
    var circuit = app.circuit;
    var p = clampPosition(app, type, LS.circuit.snap(x), LS.circuit.snap(y));
    var occupied = function () {
      return circuit.components.some(function (c) { return c.x === p.x && c.y === p.y; });
    };
    for (var tries = 0; tries < 50 && occupied(); tries++) {
      p = clampPosition(app, type, p.x + LS.GRID * 2, p.y + LS.GRID * 2);
    }
    var comp = LS.circuit.addComponent(circuit, type, p.x, p.y);
    app.selectedId = comp.id;
    app.changed();
    return comp;
  }

  // 팔레트 클릭: 작업 영역 가운데쯤에 놓음
  function placeAtCenter(app, type) {
    var def = LS.components.get(type);
    return placeComponent(app, type, app.width / 2 - def.width / 2, app.height / 2 - def.height / 2);
  }

  function deleteSelected(app) {
    if (!app.selectedId) return;
    LS.circuit.removeComponent(app.circuit, app.selectedId);
    app.selectedId = null;
    app.changed();
  }

  function onMouseDown(app, e) {
    if (e.button !== 0) return;
    var p = canvasPoint(app.canvas, e);
    var hit = LS.circuit.hitTestComponent(app.circuit, p.x, p.y);
    if (hit) {
      app.selectedId = hit.id;
      LS.circuit.bringToFront(app.circuit, hit.id);
      drag = { id: hit.id, dx: p.x - hit.x, dy: p.y - hit.y, startX: p.x, startY: p.y, moved: false };
    } else {
      app.selectedId = null;
    }
    app.canvas.focus();
    app.refresh();
  }

  function onMouseMove(app, e) {
    var p = canvasPoint(app.canvas, e);
    if (!drag) {
      var hit = LS.circuit.hitTestComponent(app.circuit, p.x, p.y);
      app.canvas.style.cursor = hit ? 'move' : 'default';
      return;
    }
    if (!drag.moved && Math.abs(p.x - drag.startX) + Math.abs(p.y - drag.startY) < DRAG_THRESHOLD) return;
    drag.moved = true;
    var comp = LS.circuit.findComponent(app.circuit, drag.id);
    var q = clampPosition(app, comp.type, p.x - drag.dx, p.y - drag.dy);
    LS.circuit.moveComponent(app.circuit, drag.id, q.x, q.y);
    app.refresh();
  }

  function onMouseUp(app) {
    if (drag && drag.moved) app.changed();
    drag = null;
  }

  function onKeyDown(app, e) {
    // 속성 패널 입력 중에는 지우지 않음
    var tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      deleteSelected(app);
    } else if (e.key === 'Escape') {
      app.selectedId = null;
      app.refresh();
    }
  }

  function init(app) {
    var canvas = app.canvas;
    canvas.addEventListener('mousedown', function (e) { onMouseDown(app, e); });
    window.addEventListener('mousemove', function (e) { onMouseMove(app, e); });
    window.addEventListener('mouseup', function () { onMouseUp(app); });
    document.addEventListener('keydown', function (e) { onKeyDown(app, e); });

    // 팔레트에서 끌어다 놓기
    canvas.addEventListener('dragover', function (e) { e.preventDefault(); });
    canvas.addEventListener('drop', function (e) {
      e.preventDefault();
      var type = e.dataTransfer.getData('text/plain');
      var def = LS.components.get(type);
      if (!def) return;
      var p = canvasPoint(canvas, e);
      placeComponent(app, type, p.x - def.width / 2, p.y - def.height / 2);
    });
  }

  LS.editor = { init: init, placeAtCenter: placeAtCenter, deleteSelected: deleteSelected };
})(window.LogicSim);
