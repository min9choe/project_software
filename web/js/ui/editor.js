// 편집기 (M1) + 배선 조작 (M3)
// 포인터 이벤트라서 마우스, 터치, 펜 모두 같은 코드로 처리
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var DRAG_THRESHOLD = 3; // 이 거리(px)보다 적게 움직이면 클릭으로 봄
  var drag = null;        // 소자 끌기: { id, dx, dy, startX, startY, moved }
  var wiring = null;      // 배선 중: { from: {comp, port, dir}, x, y, startX, startY, moved }

  // 화면 좌표 -> 캔버스 좌표 (스크롤해도 getBoundingClientRect가 맞춰 줌)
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

  function select(app, compId, wireId) {
    app.selectedId = compId || null;
    app.selectedWireId = wireId || null;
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
    select(app, comp.id);
    app.changed();
    return comp;
  }

  // 팔레트 클릭 시 화면 가운데쯤에 놓음
  function placeAtCenter(app, type) {
    var def = LS.components.get(type);
    return placeComponent(app, type, app.width / 2 - def.width / 2, app.height / 2 - def.height / 2);
  }

  function deleteSelected(app) {
    if (app.selectedId) {
      LS.circuit.removeComponent(app.circuit, app.selectedId);
    } else if (app.selectedWireId) {
      LS.circuit.removeWire(app.circuit, app.selectedWireId);
    } else {
      return;
    }
    select(app, null);
    app.changed();
  }

  function toggleInput(app, comp) {
    comp.props.value = comp.props.value ? 0 : 1;
    app.changed();
  }

  // 배선 끝내기: 놓은 곳이 포트면 연결 시도
  function finishWiring(app, target) {
    var from = wiring.from;
    wiring = null;
    app.wiring = null;
    if (!target || (target.comp === from.comp && target.port === from.port)) {
      app.refresh();
      return;
    }
    try {
      var w = LS.circuit.connectPorts(app.circuit, from, target);
      select(app, null, w.id);
      app.changed();
    } catch (err) {
      app.notice(err.message);
      app.refresh();
    }
  }

  function onMouseDown(app, e) {
    if (e.button !== 0) return;
    if (e.pointerType && e.pointerType !== 'mouse') e.preventDefault(); // 터치로 끌 때 화면이 움직이지 않게
    var p = canvasPoint(app.canvas, e);
    app.canvas.focus();

    // 클릭-클릭 방식으로 배선 중이면 두 번째 클릭에서 끝냄
    if (wiring) {
      finishWiring(app, LS.circuit.hitTestPort(app.circuit, p.x, p.y));
      return;
    }

    var port = LS.circuit.hitTestPort(app.circuit, p.x, p.y);
    if (port) {
      wiring = { from: port, x: p.x, y: p.y, startX: p.x, startY: p.y, moved: false };
      app.wiring = wiring;
      select(app, null);
      app.refresh();
      return;
    }

    var hit = LS.circuit.hitTestComponent(app.circuit, p.x, p.y);
    if (hit) {
      select(app, hit.id);
      LS.circuit.bringToFront(app.circuit, hit.id);
      drag = { id: hit.id, dx: p.x - hit.x, dy: p.y - hit.y, startX: p.x, startY: p.y, moved: false };
      app.refresh();
      return;
    }

    var w = LS.circuit.hitTestWire(app.circuit, p.x, p.y);
    select(app, null, w ? w.id : null);
    app.refresh();
  }

  function onMouseMove(app, e) {
    var p = canvasPoint(app.canvas, e);
    if (wiring) {
      wiring.x = p.x;
      wiring.y = p.y;
      if (Math.abs(p.x - wiring.startX) + Math.abs(p.y - wiring.startY) >= DRAG_THRESHOLD) wiring.moved = true;
      app.hoverPort = LS.circuit.hitTestPort(app.circuit, p.x, p.y);
      app.redraw();
      return;
    }
    if (!drag) {
      if (e.target !== app.canvas) return;
      var port = LS.circuit.hitTestPort(app.circuit, p.x, p.y);
      var hit = port ? null : LS.circuit.hitTestComponent(app.circuit, p.x, p.y);
      var wire = (port || hit) ? null : LS.circuit.hitTestWire(app.circuit, p.x, p.y);
      app.canvas.style.cursor = port ? 'crosshair' : hit ? (hit.type === 'INPUT' ? 'pointer' : 'move') : wire ? 'pointer' : 'default';
      var old = app.hoverPort;
      app.hoverPort = port;
      if ((old && old.comp + old.port) !== (port && port.comp + port.port)) app.redraw();
      return;
    }
    if (!drag.moved && Math.abs(p.x - drag.startX) + Math.abs(p.y - drag.startY) < DRAG_THRESHOLD) return;
    drag.moved = true;
    var comp = LS.circuit.findComponent(app.circuit, drag.id);
    var q = clampPosition(app, comp.type, p.x - drag.dx, p.y - drag.dy);
    LS.circuit.moveComponent(app.circuit, drag.id, q.x, q.y);
    app.refresh();
  }

  function onMouseUp(app, e) {
    if (wiring) {
      // 끌어서 놓은 경우에만 여기서 끝냄. 제자리 클릭이면 다음 클릭을 기다림
      if (wiring.moved) {
        var p = canvasPoint(app.canvas, e);
        finishWiring(app, LS.circuit.hitTestPort(app.circuit, p.x, p.y));
      }
      return;
    }
    if (drag) {
      var comp = LS.circuit.findComponent(app.circuit, drag.id);
      if (drag.moved) app.changed();
      else if (comp && comp.type === 'INPUT') toggleInput(app, comp); // 끌지 않고 클릭하면 0/1 토글
    }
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
      LS.panels.closeModal();
      wiring = null;
      app.wiring = null;
      select(app, null);
      app.refresh();
    }
  }

  function init(app) {
    var canvas = app.canvas;
    canvas.addEventListener('pointerdown', function (e) { onMouseDown(app, e); });
    window.addEventListener('pointermove', function (e) { onMouseMove(app, e); });
    window.addEventListener('pointerup', function (e) { onMouseUp(app, e); });
    window.addEventListener('pointercancel', function () {
      if (drag && drag.moved) app.changed();
      drag = null;
    });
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

  // 새 회로나 불러오기 때 진행 중인 조작을 취소
  function reset(app) {
    drag = null;
    wiring = null;
    app.wiring = null;
    app.hoverPort = null;
  }

  LS.editor = {
    init: init, reset: reset, placeAtCenter: placeAtCenter,
    deleteSelected: deleteSelected, toggleInput: toggleInput
  };
})(window.LogicSim);
