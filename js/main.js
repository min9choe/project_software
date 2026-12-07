// 앱 상태와 초기화
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var noticeTimer = null;
  var STORAGE_KEY = 'logicsim.circuit'; // localStorage 키
  var TICK_MS = 20;                     // 클록 타이머 간격
  var clockTimer = null;
  var lastTick = 0;
  var resizing = false;

  var app = {
    circuit: LS.circuit.createCircuit(),
    selectedId: null,
    selectedWireId: null,
    showValues: true,      // 포트 옆 0/1 표시
    hoverPort: null,       // 마우스가 올라간 포트 (강조 표시)
    wiring: null,          // 배선 중인 임시 선
    message: '',           // 상태 표시줄 안내 문구
    sim: { stable: true, iterations: 0 }, // 마지막 시뮬레이션 결과
    clockRunning: false,
    canvas: null,
    ctx: null,
    width: 0,
    height: 0,

    // 캔버스만 다시 그림
    redraw: function () {
      LS.renderer.render(app.ctx, app.circuit, {
        width: app.width, height: app.height,
        selectedId: app.selectedId, selectedWireId: app.selectedWireId,
        showValues: app.showValues, hoverPort: app.hoverPort, wiring: app.wiring
      });
    },
    // 캔버스 + 패널 갱신 (선택 변경, 드래그 중)
    refresh: function () {
      app.redraw();
      LS.panels.updateProperties(app, document.getElementById('properties'));
      LS.panels.updateStatus(app, document.getElementById('status'));
    },
    simulate: function () {
      app.sim = LS.engine.run(app.circuit);
    },
    // 회로가 바뀌면 항상 이걸 부름: 계산 -> 자동 저장 -> 다시 그리기
    changed: function () {
      app.simulate();
      app.save();
      fitCanvas();
      app.refresh();
    },
    // 자동 저장. localStorage를 못 쓰는 환경이면 그냥 넘어감
    save: function () {
      try {
        window.localStorage.setItem(STORAGE_KEY, LS.serialize.stringify(app.circuit));
      } catch (e) { /* 사생활 보호 모드 등 */ }
    },
    // 새 회로, 불러오기, 예제에서 회로 교체
    setCircuit: function (circuit) {
      app.circuit = circuit;
      app.selectedId = null;
      app.selectedWireId = null;
      LS.editor.reset(app);
      app.changed();
    },
    toggleClock: function () {
      if (app.clockRunning) {
        clearInterval(clockTimer);
        app.clockRunning = false;
      } else {
        lastTick = Date.now();
        clockTimer = setInterval(onTick, TICK_MS);
        app.clockRunning = true;
      }
      LS.panels.updateClockButtons(app);
      LS.panels.updateStatus(app, document.getElementById('status'));
    },
    stepClock: function () {
      app.sim = LS.engine.step(app.circuit);
      app.refresh();
    },
    resetState: function () {
      app.sim = LS.engine.reset(app.circuit);
      app.refresh();
    },
    // 상태 표시줄에 잠깐 안내 문구 표시
    notice: function (text) {
      app.message = text;
      LS.panels.updateStatus(app, document.getElementById('status'));
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(function () {
        app.message = '';
        LS.panels.updateStatus(app, document.getElementById('status'));
      }, 3000);
    }
  };

  // 클록 타이머: 지난 시간만큼 클록을 진행하고, 바뀌었으면 다시 그림
  function onTick() {
    var now = Date.now();
    var result = LS.engine.tick(app.circuit, now - lastTick);
    lastTick = now;
    if (result) {
      app.sim = result;
      app.redraw();
      LS.panels.updateStatus(app, document.getElementById('status'));
    }
  }

  // 캔버스를 작업 영역 크기에 맞춤 (고해상도 화면은 dpr 배율)
  // 회로가 화면보다 크면 그만큼 키우고 스크롤로 봄
  function resize() {
    var wrap = app.canvas.parentElement;
    var dpr = window.devicePixelRatio || 1;
    var ext = contentExtent();
    var w = Math.max(wrap.clientWidth, ext.right);
    var h = Math.max(wrap.clientHeight, ext.bottom);
    app.width = w;
    app.height = h;
    app.canvas.width = app.width * dpr;
    app.canvas.height = app.height * dpr;
    app.canvas.style.width = app.width + 'px';
    app.canvas.style.height = app.height + 'px';
    app.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 스크롤바가 생기거나 없어지면 보이는 폭이 바뀌어서 한 번 더 맞춤
    if (!resizing) {
      resizing = true;
      fitCanvas();
      resizing = false;
    }
    app.redraw();
  }

  // 소자들의 오른쪽/아래 끝 + 여백 80px
  function contentExtent() {
    var right = 0, bottom = 0, margin = LS.GRID * 4;
    app.circuit.components.forEach(function (c) {
      var def = LS.components.get(c.type);
      if (!def) return;
      right = Math.max(right, c.x + def.width + margin);
      bottom = Math.max(bottom, c.y + def.height + margin);
    });
    return { right: right, bottom: bottom };
  }

  function fitCanvas() {
    var wrap = app.canvas.parentElement;
    var ext = contentExtent();
    var w = Math.max(wrap.clientWidth, ext.right);
    var h = Math.max(wrap.clientHeight, ext.bottom);
    if (w !== app.width || h !== app.height) resize();
  }

  // 마지막 자동 저장 회로 복원
  function restore() {
    try {
      var text = window.localStorage.getItem(STORAGE_KEY);
      if (!text) return;
      var result = LS.serialize.parse(text);
      if (result.circuit) app.circuit = result.circuit;
    } catch (e) { /* 저장소를 못 쓰면 빈 회로로 시작 */ }
  }

  function start() {
    app.canvas = document.getElementById('workspace');
    app.ctx = app.canvas.getContext('2d');
    LS.panels.buildPalette(app, document.getElementById('palette'));
    LS.panels.initToolbar(app);
    LS.editor.init(app);
    restore();
    window.addEventListener('resize', resize);
    resize();
    fitCanvas();
    app.changed();
  }

  LS.app = app;
  document.addEventListener('DOMContentLoaded', start);
})(window.LogicSim);
