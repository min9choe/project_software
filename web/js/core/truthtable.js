// M5 진리표 생성기 (DOM 의존 없음)
// 모든 입력 스위치(라벨 순)의 2^n 조합을 회로 복사본에 넣어 계산하고 출력 LED 값을 기록
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var MAX_INPUTS = 6; // 64행

  function name(c) {
    return (c.props && c.props.label) || c.id;
  }

  // 라벨 순 정렬 (라벨이 같으면 id 순)
  function byLabel(a, b) {
    var x = name(a), y = name(b);
    if (x !== y) return x < y ? -1 : 1;
    return a.id < b.id ? -1 : 1;
  }

  function ofType(circuit, type) {
    return circuit.components.filter(function (c) { return c.type === type; }).sort(byLabel);
  }

  // 반환: { ok: false, reason } 또는
  //       { ok: true, inputs: [라벨], outputs: [라벨], rows: [{ inputs: [0/1], outputs: [0/1 또는 null] }], unstable }
  function generate(circuit) {
    var sequential = circuit.components.some(function (c) {
      return c.type === 'CLOCK' || LS.components.get(c.type).clocked;
    });
    if (sequential) return { ok: false, reason: '순차회로(클록, 플립플롭이 있는 회로)는 진리표 대상이 아닙니다.' };

    var inputs = ofType(circuit, 'INPUT');
    var outputs = ofType(circuit, 'OUTPUT');
    if (inputs.length === 0) return { ok: false, reason: '입력 스위치가 없습니다.' };
    if (outputs.length === 0) return { ok: false, reason: '출력 LED가 없습니다.' };
    if (inputs.length > MAX_INPUTS) {
      return { ok: false, reason: '입력이 ' + inputs.length + '개입니다. 진리표는 입력 ' + MAX_INPUTS + '개(64행)까지 만들 수 있습니다.' };
    }

    var n = inputs.length;
    var rows = [];
    var unstable = false;
    for (var k = 0; k < (1 << n); k++) {
      // 행마다 새 복사본: 화면의 회로는 바꾸지 않고, 이전 행의 상태도 남지 않음
      var copy = LS.serialize.clone(circuit);
      var byId = {};
      copy.components.forEach(function (c) { byId[c.id] = c; });

      // 첫 번째 입력이 최상위 비트 (000, 001, 010, …)
      var bits = inputs.map(function (c, i) { return (k >> (n - 1 - i)) & 1; });
      inputs.forEach(function (c, i) { byId[c.id].props.value = bits[i]; });

      var r = LS.engine.run(copy);
      if (!r.stable) unstable = true;
      rows.push({
        inputs: bits,
        outputs: outputs.map(function (c) { return r.stable ? byId[c.id].state.inputs['in'] : null; })
      });
    }
    return { ok: true, inputs: inputs.map(name), outputs: outputs.map(name), rows: rows, unstable: unstable };
  }

  // CSV 문자열 (발진한 칸은 X)
  function toCSV(table) {
    var lines = [table.inputs.concat(table.outputs).join(',')];
    table.rows.forEach(function (r) {
      lines.push(r.inputs.concat(r.outputs.map(function (v) { return v === null ? 'X' : v; })).join(','));
    });
    return lines.join('\r\n') + '\r\n';
  }

  LS.truthtable = { MAX_INPUTS: MAX_INPUTS, generate: generate, toCSV: toCSV };
})(window.LogicSim);
