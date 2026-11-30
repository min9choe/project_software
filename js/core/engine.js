// M4 시뮬레이션 엔진 (DOM 의존 없음)
//  - 조합회로: 반복 완화(relaxation). 출력이 바뀌지 않을 때까지 모든 소자를 평가
//  - 순차회로: CLK 입력의 상승 에지(0→1)에서 에지 직전 값으로 플립플롭 상태 갱신
// 실행 중 값은 comp.state에 둠 (저장하지 않음)
//   state.inputs  {포트: 값}  마지막으로 읽은 입력값
//   state.outputs {포트: 값}  출력값
//   state.q       플립플롭 상태 (초기값 0)
//   state.prevClk 플립플롭이 직전에 본 CLK 값 (에지 검출용)
//   state.level   클록 출력 레벨, state.elapsed 클록 경과 시간(ms)
window.LogicSim = window.LogicSim || {};

(function (LS) {
  // 실행 상태가 없으면 초기값으로 만듦
  function ensureState(comp) {
    var def = LS.components.get(comp.type);
    if (!comp.state) comp.state = {};
    var s = comp.state;
    if (!s.inputs) s.inputs = {};
    if (!s.outputs) s.outputs = {};
    def.outputs.forEach(function (p) {
      if (s.outputs[p.name] === undefined) s.outputs[p.name] = 0;
    });
    if (def.clocked && s.q === undefined) s.q = 0;
    if (comp.type === 'CLOCK' && s.level === undefined) { s.level = 0; s.elapsed = 0; }
  }

  // 빠르게 찾기 위한 색인: id → 소자, "소자id.입력포트" → 연결선 출발지
  function buildIndex(circuit) {
    var byId = {}, driver = {};
    circuit.components.forEach(function (c) { byId[c.id] = c; });
    circuit.wires.forEach(function (w) { driver[w.to.comp + '.' + w.to.port] = w.from; });
    return { byId: byId, driver: driver };
  }

  // 소자의 입력값 읽기. 연결되지 않은 입력은 0
  function readInputs(comp, def, idx) {
    var inp = {};
    def.inputs.forEach(function (p) {
      var src = idx.driver[comp.id + '.' + p.name];
      var from = src ? idx.byId[src.comp] : null;
      inp[p.name] = from && from.state.outputs[src.port] ? 1 : 0;
    });
    return inp;
  }

  // 조합 논리를 안정될 때까지 반복 계산
  // 반환: { stable: 안정 여부, iterations: 반복 횟수 }
  function settle(circuit) {
    circuit.components.forEach(ensureState);
    var idx = buildIndex(circuit);
    var max = circuit.components.length * 2 + 10;
    for (var it = 1; it <= max; it++) {
      var changed = false;
      circuit.components.forEach(function (c) {
        var def = LS.components.get(c.type);
        var inp = readInputs(c, def, idx);
        c.state.inputs = inp;
        var out = def.evaluate(inp, c);
        def.outputs.forEach(function (p) {
          var v = out[p.name] ? 1 : 0;
          if (c.state.outputs[p.name] !== v) {
            c.state.outputs[p.name] = v; // 바로 반영해 같은 반복 안에서 다음 소자가 새 값을 읽음
            changed = true;
          }
        });
      });
      if (!changed) return { stable: true, iterations: it };
    }
    return { stable: false, iterations: max }; // 발진: 마지막 값을 그대로 둠
  }

  // 회로 전체 계산: 안정화 → 상승 에지 검출 → 플립플롭 갱신 → 다시 안정화 …
  // 플립플롭 출력이 다른 플립플롭의 CLK로 이어지는 경우(비동기 카운터)도 다음 차례에서 처리
  function run(circuit) {
    var rounds = 0;
    var maxRounds = circuit.components.length + 2;
    for (;;) {
      var result = settle(circuit);
      if (!result.stable) return result;

      // 이번에 CLK가 0→1로 바뀐 플립플롭 찾기
      var fired = [];
      circuit.components.forEach(function (c) {
        if (!LS.components.get(c.type).clocked) return;
        var clk = c.state.inputs.CLK;
        if (c.state.prevClk === 0 && clk === 1) fired.push(c);
        c.state.prevClk = clk;
      });
      if (fired.length === 0 || ++rounds > maxRounds) return result;

      // 에지 직전 값(지금 안정된 입력값)을 모두 먼저 샘플링한 뒤 한꺼번에 갱신
      // → 갱신 순서가 결과에 영향을 주지 않음
      var samples = fired.map(function (c) {
        var s = {};
        for (var k in c.state.inputs) s[k] = c.state.inputs[k];
        return s;
      });
      fired.forEach(function (c, i) {
        LS.components.get(c.type).onEdge(samples[i], c.state);
      });
    }
  }

  function clocks(circuit) {
    return circuit.components.filter(function (c) { return c.type === 'CLOCK'; });
  }

  // 시간 흐름: dt(ms)만큼 지나면 클록마다 반주기(period/2)가 찰 때 레벨을 뒤집음
  // 바뀐 클록이 있으면 다시 계산하고 결과를, 없으면 null 반환
  function tick(circuit, dt) {
    var toggled = false;
    clocks(circuit).forEach(function (c) {
      ensureState(c);
      var half = Math.max(50, (c.props.period || 1000) / 2);
      c.state.elapsed += dt;
      if (c.state.elapsed >= half) {
        c.state.elapsed = Math.min(c.state.elapsed - half, half);
        c.state.level = 1 - c.state.level;
        toggled = true;
      }
    });
    return toggled ? run(circuit) : null;
  }

  // 한 단계 진행: 모든 클록에 상승 에지 한 번 (높으면 내렸다가 올림)
  function step(circuit) {
    var list = clocks(circuit);
    list.forEach(ensureState);
    var result;
    if (list.some(function (c) { return c.state.level === 1; })) {
      list.forEach(function (c) { c.state.level = 0; });
      result = run(circuit);
      if (!result.stable) return result;
    }
    list.forEach(function (c) { c.state.level = 1; c.state.elapsed = 0; });
    return run(circuit);
  }

  // 실행 상태 초기화: 플립플롭 Q=0, 클록 0
  function reset(circuit) {
    circuit.components.forEach(function (c) { delete c.state; });
    return run(circuit);
  }

  LS.engine = { ensureState: ensureState, settle: settle, run: run, tick: tick, step: step, reset: reset };
})(window.LogicSim);
