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

  function updateProperties(app, el) {
    el.innerHTML = '';
    var comp = app.selectedId ? LS.circuit.findComponent(app.circuit, app.selectedId) : null;
    if (!comp) {
      var p = document.createElement('p');
      p.className = 'hint';
      p.textContent = '소자를 클릭하면 속성이 여기에 표시됩니다.';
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

    var del = document.createElement('button');
    del.className = 'danger';
    del.textContent = '삭제 (Delete)';
    del.addEventListener('click', function () { LS.editor.deleteSelected(app); });
    el.appendChild(del);
  }

  function updateStatus(app, el) {
    el.textContent = '소자 ' + app.circuit.components.length + '개 · 연결선 ' + app.circuit.wires.length + '개';
  }

  function initToolbar(app) {
    document.getElementById('btn-new').addEventListener('click', function () {
      if (app.circuit.components.length > 0 && !window.confirm('현재 회로를 지우고 새로 시작할까요?')) return;
      app.circuit = LS.circuit.createCircuit();
      app.selectedId = null;
      app.changed();
    });
  }

  LS.panels = {
    buildPalette: buildPalette,
    updateProperties: updateProperties,
    updateStatus: updateStatus,
    initToolbar: initToolbar
  };
})(window.LogicSim);
