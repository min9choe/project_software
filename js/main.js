// 초기화: 앱 상태를 만들고 편집기, 패널, 캔버스를 연결
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var app = {
    circuit: LS.circuit.createCircuit(),
    selectedId: null,
    canvas: null,
    ctx: null,
    width: 0,
    height: 0,

    // 캔버스만 다시 그림
    redraw: function () {
      LS.renderer.render(app.ctx, app.circuit, { width: app.width, height: app.height, selectedId: app.selectedId });
    },
    // 캔버스 + 패널 갱신 (선택 변경, 드래그 중)
    refresh: function () {
      app.redraw();
      LS.panels.updateProperties(app, document.getElementById('properties'));
      LS.panels.updateStatus(app, document.getElementById('status'));
    },
    // 회로 내용이 바뀌었을 때 (이후 시뮬레이션 재계산, 자동 저장도 여기서)
    changed: function () {
      app.refresh();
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
    app.refresh();
  }

  LS.app = app;
  document.addEventListener('DOMContentLoaded', start);
})(window.LogicSim);
