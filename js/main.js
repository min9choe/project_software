// 초기화: 앱 상태를 만들고 편집기, 패널, 캔버스를 연결
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var noticeTimer = null;

  var app = {
    circuit: LS.circuit.createCircuit(),
    selectedId: null,      // 선택한 소자 id
    selectedWireId: null,  // 선택한 연결선 id
    showValues: true,      // 포트 옆 0/1 표시
    hoverPort: null,       // 마우스가 올라간 포트 (강조 표시)
    wiring: null,          // 배선 중인 임시 선
    message: '',           // 상태 표시줄 안내 문구
    sim: { stable: true, iterations: 0 }, // 마지막 시뮬레이션 결과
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
    // 회로 내용이 바뀌었을 때: 다시 계산 → 화면 갱신
    changed: function () {
      app.simulate();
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

  function start() {
    app.canvas = document.getElementById('workspace');
    app.ctx = app.canvas.getContext('2d');
    LS.panels.buildPalette(app, document.getElementById('palette'));
    LS.panels.initToolbar(app);
    LS.editor.init(app);
    window.addEventListener('resize', resize);
    resize();
    app.changed();
  }

  LS.app = app;
  document.addEventListener('DOMContentLoaded', start);
})(window.LogicSim);
