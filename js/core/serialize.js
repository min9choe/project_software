// M6 저장·불러오기: 회로 ↔ JSON, 형식 검사 (DOM 의존 없음)
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var VERSION = 1;

  function copy(obj) {
    return JSON.parse(JSON.stringify(obj || {}));
  }

  // 저장할 내용만 골라 냄 (실행 중 값 comp.state는 저장하지 않음)
  function toData(circuit) {
    return {
      version: VERSION,
      components: circuit.components.map(function (c) {
        return { id: c.id, type: c.type, x: c.x, y: c.y, props: copy(c.props) };
      }),
      wires: circuit.wires.map(function (w) {
        return {
          id: w.id,
          from: { comp: w.from.comp, port: w.from.port },
          to: { comp: w.to.comp, port: w.to.port }
        };
      })
    };
  }

  function stringify(circuit) {
    return JSON.stringify(toData(circuit), null, 2);
  }

  // 실행 상태 없이 회로 구조만 복사 (진리표 계산용)
  function clone(circuit) {
    return copy(toData(circuit));
  }

  function fail(msg) {
    return { circuit: null, error: msg };
  }

  function isNumber(v) {
    return typeof v === 'number' && isFinite(v);
  }

  // 속성 검사: 정의에 있는 속성만 받고, 값이 이상하면 기본값을 씀
  function readProps(def, src) {
    var props = copy(def.defaultProps);
    if (!src || typeof src !== 'object') return props;
    if ('label' in props && typeof src.label === 'string') props.label = src.label.slice(0, 4);
    if ('value' in props) props.value = src.value ? 1 : 0;
    if ('period' in props && isNumber(src.period) && src.period >= 100) props.period = src.period;
    return props;
  }

  // 읽어 들인 객체를 검사해 회로로 만듦
  // 반환: { circuit, error } — 문제가 있으면 circuit은 null이고 error에 이유
  function fromData(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return fail('회로 파일 형식이 아닙니다.');
    if (data.version !== VERSION) return fail('지원하지 않는 버전입니다 (version: ' + data.version + ').');
    if (!Array.isArray(data.components) || !Array.isArray(data.wires)) {
      return fail('components 또는 wires 목록이 없습니다.');
    }

    var circuit = LS.circuit.createCircuit();
    var seen = {};
    for (var i = 0; i < data.components.length; i++) {
      var c = data.components[i];
      if (!c || typeof c.id !== 'string' || !c.id) return fail((i + 1) + '번째 소자에 id가 없습니다.');
      if (seen[c.id]) return fail('소자 id가 중복됩니다: ' + c.id);
      var def = LS.components.get(c.type);
      if (!def) return fail('알 수 없는 소자 종류입니다: ' + c.type);
      if (!isNumber(c.x) || !isNumber(c.y)) return fail('소자 위치가 숫자가 아닙니다: ' + c.id);
      seen[c.id] = true;
      circuit.components.push({
        id: c.id, type: c.type,
        x: LS.circuit.snap(c.x), y: LS.circuit.snap(c.y),
        props: readProps(def, c.props)
      });
    }

    var wireIds = {};
    for (var k = 0; k < data.wires.length; k++) {
      var w = data.wires[k];
      if (!w || typeof w.id !== 'string' || !w.id) return fail((k + 1) + '번째 연결선에 id가 없습니다.');
      if (wireIds[w.id]) return fail('연결선 id가 중복됩니다: ' + w.id);
      if (!w.from || !w.to) return fail('연결선 ' + w.id + '에 from/to가 없습니다.');
      var err = LS.circuit.checkWire(circuit, w.from, w.to);
      if (err) return fail('연결선 ' + w.id + ': ' + err);
      if (LS.circuit.wireInto(circuit, w.to.comp, w.to.port)) {
        return fail('입력 포트 하나에 연결선이 둘 이상입니다: ' + w.to.comp + '.' + w.to.port);
      }
      wireIds[w.id] = true;
      circuit.wires.push({
        id: w.id,
        from: { comp: w.from.comp, port: w.from.port },
        to: { comp: w.to.comp, port: w.to.port }
      });
    }
    return { circuit: circuit, error: null };
  }

  // JSON 문자열 → 회로
  function parse(text) {
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return fail('JSON 문법 오류입니다: ' + e.message);
    }
    return fromData(data);
  }

  LS.serialize = {
    VERSION: VERSION, toData: toData, stringify: stringify, clone: clone,
    fromData: fromData, parse: parse
  };
})(window.LogicSim);
