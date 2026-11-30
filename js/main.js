// 초기화: 앱 상태를 만들고 편집기, 패널, 캔버스를 연결
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var noticeTimer = null;
  var STORAGE_KEY = 'logicsim.circuit'; // 자동 저장 키
  var TICK_MS = 20;                     // 클록 타이머 간격
  var clockTimer = null;
  var lastTick = 0;

  var app = {
    circuit: LS.circuit.createCircuit(),
    selectedId: null,      // 선택한 소자 id
    selectedWireId: null,  // 선택한 연결선 id
    showValues: true,      // 포트 옆 0/1 표시
    hoverPort: null,       // 마우스가 올라간 포트 (강조 표시)
    wiring: null,          // 배선 중인 임시 선
    message: '',           // 상태 표시줄 안내 문구
    sim: { stable: true, iterations: 0 }, // 마지막 시뮬레이션 결과
    clockRunning: false,   // 클록 실행 중인지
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
    // 다시 계산 (M4)
    simulate: function () {
      app.sim = LS.engine.run(app.circuit);
    },
    // 회로 내용이 바뀌었을 때: 다시 계산 → 자동 저장 → 화면 갱신
    changed: function () {
      app.simulate();
      app.save();
      app.refresh();
    },
    // M6 자동 저장 (브라우저 localStorage). 막혀 있으면 조용히 넘어감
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
    // 클록 실행 / 일시정지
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
    // 한 단계 진행: 상승 에지 한 번
    stepClock: function () {
      app.sim = LS.engine.step(app.circuit);
      app.refresh();
    },
    // 플립플롭과 클록 상태 초기화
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

  // 캔버스 크기를 작업 영역에 맞추고 고해상도 화면 대응
  function resize() {
    var wrap = app.canvas.parentElement;
    var dpr = window.devicePixelRatio || 1;
    app.width = wrap.clientWidth;
    app.height = wrap.clientHeight;
    app.canvas.width = app.width * dpr;
    app.canvas.height = app.height * dpr;
    app.canvas.style.width = app.width + 'px';
    app.canvas.style.height = app.height + 'px';
    app.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    app.redraw();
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
    app.changed();
  }

  LS.app = app;
  document.addEventListener('DOMContentLoaded', start);
})(window.LogicSim);
