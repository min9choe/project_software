// 툴바, 팔레트, 속성 패널, 상태 표시줄
window.LogicSim = window.LogicSim || {};

(function (LS) {
  var GROUPS = [
    { id: 'io', title: '입력 / 출력' },
    { id: 'gate', title: '게이트' },
    { id: 'ff', title: '플립플롭' }
  ];

  function buildPalette(app, el) {
    el.innerHTML = '';
    GROUPS.forEach(function (g) {
      var h = document.createElement('h3');
      h.textContent = g.title;
      el.appendChild(h);
      LS.components.list().forEach(function (def) {
        if (def.group !== g.id) return;
        var btn = document.createElement('button');
        btn.className = 'palette-item';
        btn.textContent = def.label;
        btn.title = '클릭하거나 작업 영역으로 끌어다 놓기';
        btn.draggable = true;
        btn.dataset.type = def.type;
        btn.addEventListener('click', function () { LS.editor.placeAtCenter(app, def.type); });
        btn.addEventListener('dragstart', function (e) {
          e.dataTransfer.setData('text/plain', def.type);
        });
        el.appendChild(btn);
      });
    });
  }

  function row(label, value) {
    var div = document.createElement('div');
    div.className = 'prop-row';
    var l = document.createElement('span');
    l.textContent = label;
    div.appendChild(l);
    if (typeof value === 'string') {
      var v = document.createElement('span');
      v.textContent = value;
      div.appendChild(v);
    } else {
      div.appendChild(value);
    }
    return div;
  }

  function button(text, cls, onClick) {
    var b = document.createElement('button');
    if (cls) b.className = cls;
    b.textContent = text;
    b.addEventListener('click', onClick);
    return b;
  }

  // 포트 이름을 "소자이름.포트"로 표시
  function portText(app, ref) {
    var c = LS.circuit.findComponent(app.circuit, ref.comp);
    if (!c) return ref.comp + '.' + ref.port;
    var name = (c.props && c.props.label) || LS.components.get(c.type).label;
    return name + '(' + c.id + ').' + ref.port;
  }

  function wireProperties(app, el, w) {
    el.appendChild(row('종류', '연결선'));
    el.appendChild(row('ID', w.id));
    el.appendChild(row('출발', portText(app, w.from)));
    el.appendChild(row('도착', portText(app, w.to)));
    el.appendChild(button('삭제 (Delete)', 'danger', function () { LS.editor.deleteSelected(app); }));
  }

  function updateProperties(app, el) {
    el.innerHTML = '';
    var wire = app.selectedWireId ? LS.circuit.findWire(app.circuit, app.selectedWireId) : null;
    if (wire) {
      wireProperties(app, el, wire);
      return;
    }
    var comp = app.selectedId ? LS.circuit.findComponent(app.circuit, app.selectedId) : null;
    if (!comp) {
      var p = document.createElement('p');
      p.className = 'hint';
      p.innerHTML = '소자나 연결선을 클릭하면 속성이 여기에 표시됩니다.<br><br>' +
        '· 배선: 포트(작은 원)에서 다른 포트로 끌거나, 두 포트를 차례로 클릭<br>' +
        '· 입력 스위치: 클릭하면 0/1 전환<br>' +
        '· 삭제: Delete, 취소: Esc<br>' +
        '· 자세한 사용 방법: 툴바의 도움말(F1)';
      el.appendChild(p);
      return;
    }
    var def = LS.components.get(comp.type);
    el.appendChild(row('종류', def.label));
    el.appendChild(row('ID', comp.id));
    el.appendChild(row('위치', '(' + comp.x + ', ' + comp.y + ')'));

    if ('label' in comp.props) {
      var input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 4;
      input.value = comp.props.label;
      input.addEventListener('input', function () {
        comp.props.label = input.value;
        app.redraw();
        app.save();
      });
      el.appendChild(row('라벨', input));
    }

    if (comp.type === 'CLOCK') {
      var period = document.createElement('input');
      period.type = 'number';
      period.min = 100;
      period.step = 100;
      period.value = comp.props.period;
      period.title = '한 주기(0→1→0) 시간, 100ms 이상';
      period.addEventListener('change', function () {
        var v = parseInt(period.value, 10);
        if (!(v >= 100)) v = 100;
        comp.props.period = v;
        period.value = v;
        app.save();
      });
      el.appendChild(row('주기(ms)', period));
    }

    if (LS.components.get(comp.type).clocked) {
      el.appendChild(row('상태 Q', String(comp.state && comp.state.q ? 1 : 0)));
    }

    if (comp.type === 'INPUT') {
      el.appendChild(row('값', button(String(comp.props.value ? 1 : 0) + ' (클릭해 전환)', 'small', function () {
        LS.editor.toggleInput(app, comp);
      })));
    }

    el.appendChild(button('삭제 (Delete)', 'danger', function () { LS.editor.deleteSelected(app); }));
  }

  function updateStatus(app, el) {
    el.innerHTML = '';
    var base = document.createElement('span');
    base.textContent = '소자 ' + app.circuit.components.length + '개 · 연결선 ' + app.circuit.wires.length + '개';
    el.appendChild(base);
    var sim = document.createElement('span');
    if (app.sim.stable) {
      sim.textContent = ' · 안정 (반복 ' + app.sim.iterations + '회)';
    } else {
      sim.className = 'status-warn';
      sim.textContent = '⚠ 회로가 안정되지 않습니다(발진)';
    }
    el.appendChild(sim);
    if (app.clockRunning) {
      var clk = document.createElement('span');
      clk.textContent = ' · 클록 실행 중';
      el.appendChild(clk);
    }
    if (app.message) {
      var m = document.createElement('span');
      m.className = 'status-msg';
      m.textContent = app.message;
      el.appendChild(m);
    }
  }

  // ----- 진리표 창 (M5) -----
  function openModal(title) {
    document.getElementById('modal-title').textContent = title;
    var body = document.getElementById('modal-body');
    body.innerHTML = '';
    document.getElementById('modal').hidden = false;
    return body;
  }

  function closeModal() {
    document.getElementById('modal').hidden = true;
  }

  function cell(tag, text, cls) {
    var td = document.createElement(tag);
    td.textContent = text;
    if (cls) td.className = cls;
    return td;
  }

  // Blob으로 파일 내려받기
  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function showTruthTable(app) {
    var body = openModal('진리표');
    var t = LS.truthtable.generate(app.circuit);
    if (!t.ok) {
      body.appendChild(cell('p', t.reason, 'hint'));
      return;
    }
    body.appendChild(cell('p', '입력 ' + t.inputs.length + '개 → ' + t.rows.length + '행. ' +
      '회로 복사본으로 계산하므로 작업 화면의 입력값은 바뀌지 않습니다.', 'hint'));
    if (t.unstable) body.appendChild(cell('p', '⚠ 발진하는 행은 X로 표시했습니다.', 'warn'));

    var table = document.createElement('table');
    table.className = 'truth';
    var tr = document.createElement('tr');
    t.inputs.forEach(function (n) { tr.appendChild(cell('th', n)); });
    t.outputs.forEach(function (n, i) { tr.appendChild(cell('th', n, i === 0 ? 'out first' : 'out')); });
    var thead = document.createElement('thead');
    thead.appendChild(tr);
    table.appendChild(thead);
    var tbody = document.createElement('tbody');
    t.rows.forEach(function (r) {
      var row = document.createElement('tr');
      r.inputs.forEach(function (v) { row.appendChild(cell('td', String(v))); });
      r.outputs.forEach(function (v, i) {
        var cls = 'out' + (i === 0 ? ' first' : '') + (v === 1 ? ' one' : '');
        row.appendChild(cell('td', v === null ? 'X' : String(v), cls));
      });
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    body.appendChild(table);

    var csv = document.createElement('button');
    csv.className = 'small';
    csv.textContent = 'CSV로 내보내기';
    csv.addEventListener('click', function () {
      // 엑셀에서 한글이 깨지지 않도록 BOM을 붙임
      download('truth_table.csv', '\ufeff' + LS.truthtable.toCSV(t), 'text/csv');
    });
    body.appendChild(csv);
  }

  // ----- 도움말 창 -----
  var HELP = [
    ['소자 놓기', [
      '왼쪽 팔레트의 소자를 <b>클릭</b>하면 작업 영역 가운데에, <b>끌어다 놓으면</b> 놓은 자리에 배치됩니다.',
      '소자를 끌면 이동합니다(20px 그리드에 맞춰짐). 클릭하면 선택되고 오른쪽에 속성이 보입니다.'
    ]],
    ['배선', [
      '포트(소자 옆 작은 원)에서 다른 포트로 <b>끌어서 놓거나</b>, 두 포트를 <b>차례로 클릭</b>합니다.',
      '출력 → 입력으로만 연결되며, 이미 연결된 입력에 다시 연결하면 새 선으로 바뀝니다.',
      'HIGH(1) 신호는 주황색 굵은 선, LOW(0)는 회색 선으로 표시됩니다.'
    ]],
    ['시뮬레이션', [
      '입력 스위치를 <b>클릭</b>하면 0/1이 바뀌고 회로가 즉시 다시 계산됩니다.',
      '<b>진리표</b>: 입력(최대 6개)의 모든 조합에 대한 출력을 표로 보여 주고 CSV로 내보냅니다.',
      '<b>▶ 클록 실행 / ⏭ 한 단계 / ↺ 초기화</b>: 클록과 D·JK 플립플롭(상승 에지) 회로를 동작시킵니다.',
      '회로가 안정되지 않으면(발진) 상태 표시줄에 경고가 나옵니다.'
    ]],
    ['파일', [
      '<b>저장</b>은 circuit.json을 내려받고, <b>열기</b>로 다시 불러옵니다. 작업 내용은 브라우저에 자동 저장됩니다.',
      '<b>예제 열기</b>에서 반가산기, 전가산기, 2:1 MUX, SR 래치, 2비트 카운터, D 플립플롭 예제를 볼 수 있습니다.'
    ]],
    ['단축키', [
      '<kbd>Delete</kbd> / <kbd>Backspace</kbd> 선택 삭제, <kbd>Esc</kbd> 선택·배선 취소, 창 닫기, <kbd>F1</kbd> 도움말'
    ]]
  ];

  function showHelp() {
    var body = openModal('사용 방법');
    var box = document.createElement('div');
    box.className = 'help';
    HELP.forEach(function (sec) {
      var h = document.createElement('h3');
      h.textContent = sec[0];
      box.appendChild(h);
      var ul = document.createElement('ul');
      sec[1].forEach(function (html) {
        var li = document.createElement('li');
        li.innerHTML = html; // 고정 문구만 넣음
        ul.appendChild(li);
      });
      box.appendChild(ul);
    });
    var ver = document.createElement('p');
    ver.className = 'ver';
    ver.textContent = '웹 기반 디지털 논리회로 시뮬레이터 · 2026 졸업작품 · 최민규(2025106833)';
    box.appendChild(ver);
    body.appendChild(box);
  }

  // ----- 툴바 -----
  function initToolbar(app) {
    document.getElementById('btn-new').addEventListener('click', function () {
      if (app.circuit.components.length > 0 && !window.confirm('현재 회로를 지우고 새로 시작할까요?')) return;
      app.setCircuit(LS.circuit.createCircuit());
    });

    document.getElementById('btn-save').addEventListener('click', function () {
      download('circuit.json', LS.serialize.stringify(app.circuit), 'application/json');
      app.notice('circuit.json으로 저장했습니다.');
    });

    // 열기: 형식이 틀리면 알림창으로 이유를 보여 줌
    var fileInput = document.getElementById('file-open');
    document.getElementById('btn-open').addEventListener('click', function () {
      fileInput.value = '';
      fileInput.click();
    });
    fileInput.addEventListener('change', function () {
      var file = fileInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var result = LS.serialize.parse(reader.result);
        if (result.error) {
          window.alert('회로를 불러오지 못했습니다.\n' + result.error);
          return;
        }
        app.setCircuit(result.circuit);
        app.notice(file.name + '을(를) 불러왔습니다.');
      };
      reader.onerror = function () { window.alert('파일을 읽지 못했습니다.'); };
      reader.readAsText(file, 'utf-8');
    });

    // 예제 메뉴
    var sel = document.getElementById('sel-example');
    LS.examples.forEach(function (ex, i) {
      var opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = (i + 1) + '. ' + ex.name;
      opt.title = ex.desc;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', function () {
      var ex = LS.examples[sel.value];
      sel.value = '';
      sel.blur();
      if (!ex) return;
      if (app.circuit.components.length > 0 && !window.confirm('현재 회로 대신 예제 「' + ex.name + '」를 열까요?')) return;
      var result = LS.serialize.fromData(ex.data);
      if (result.error) { window.alert(result.error); return; }
      app.setCircuit(result.circuit);
      app.notice('예제: ' + ex.name + ' — ' + ex.desc);
    });

    document.getElementById('btn-truth').addEventListener('click', function () { showTruthTable(app); });
    document.getElementById('btn-help').addEventListener('click', showHelp);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'F1') { e.preventDefault(); showHelp(); }
    });

    document.getElementById('btn-run').addEventListener('click', function () { app.toggleClock(); });
    document.getElementById('btn-step').addEventListener('click', function () { app.stepClock(); });
    document.getElementById('btn-reset').addEventListener('click', function () { app.resetState(); });
    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('modal').addEventListener('mousedown', function (e) {
      if (e.target.id === 'modal') closeModal(); // 바깥 클릭
    });

    var showValues = document.getElementById('chk-values');
    showValues.addEventListener('change', function () {
      app.showValues = showValues.checked;
      app.redraw();
    });
  }

  function updateClockButtons(app) {
    var b = document.getElementById('btn-run');
    b.textContent = app.clockRunning ? '⏸ 일시정지' : '▶ 클록 실행';
    b.classList.toggle('active', app.clockRunning);
    document.getElementById('btn-step').disabled = app.clockRunning;
  }

  LS.panels = {
    updateClockButtons: updateClockButtons,
    buildPalette: buildPalette,
    updateProperties: updateProperties,
    updateStatus: updateStatus,
    initToolbar: initToolbar,
    showTruthTable: showTruthTable,
    showHelp: showHelp,
    closeModal: closeModal
  };
})(window.LogicSim);
