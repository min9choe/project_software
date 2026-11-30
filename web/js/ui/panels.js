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
        '· 삭제: Delete, 취소: Esc';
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
      });
      el.appendChild(row('라벨', input));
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
    if (app.message) {
      var m = document.createElement('span');
      m.className = 'status-msg';
      m.textContent = app.message;
      el.appendChild(m);
    }
  }

  function initToolbar(app) {
    document.getElementById('btn-new').addEventListener('click', function () {
      if (app.circuit.components.length > 0 && !window.confirm('현재 회로를 지우고 새로 시작할까요?')) return;
      app.circuit = LS.circuit.createCircuit();
      app.selectedId = null;
      app.selectedWireId = null;
      LS.editor.reset(app);
      app.changed();
    });
    var showValues = document.getElementById('chk-values');
    showValues.addEventListener('change', function () {
      app.showValues = showValues.checked;
      app.redraw();
    });
  }

  LS.panels = {
    buildPalette: buildPalette,
    updateProperties: updateProperties,
    updateStatus: updateStatus,
    initToolbar: initToolbar
  };
})(window.LogicSim);
