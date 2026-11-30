// 예제 회로 6종 (회로 JSON 형식의 JS 객체)
// file://에서는 fetch로 JSON 파일을 읽을 수 없어서 JS 안에 둠
window.LogicSim = window.LogicSim || {};

(function (LS) {
  // 짧게 적기 위한 도우미
  //  comps: [id, type, x, y, props]
  //  wires: ['출발소자.포트', '도착소자.포트']
  function make(comps, wires) {
    return {
      version: 1,
      components: comps.map(function (c) {
        return { id: c[0], type: c[1], x: c[2], y: c[3], props: c[4] || {} };
      }),
      wires: wires.map(function (w, i) {
        var a = w[0].split('.'), b = w[1].split('.');
        return { id: 'w' + (i + 1), from: { comp: a[0], port: a[1] }, to: { comp: b[0], port: b[1] } };
      })
    };
  }

  var list = [
    {
      name: '반가산기',
      desc: 'S = A ⊕ B, C = A · B',
      data: make([
        ['c1', 'INPUT', 100, 100, { label: 'A', value: 0 }],
        ['c2', 'INPUT', 100, 220, { label: 'B', value: 0 }],
        ['c3', 'XOR', 280, 100],
        ['c4', 'AND', 280, 220],
        ['c5', 'OUTPUT', 440, 100, { label: 'S' }],
        ['c6', 'OUTPUT', 440, 220, { label: 'C' }]
      ], [
        ['c1.out', 'c3.in0'], ['c2.out', 'c3.in1'],
        ['c1.out', 'c4.in0'], ['c2.out', 'c4.in1'],
        ['c3.out', 'c5.in'], ['c4.out', 'c6.in']
      ])
    },
    {
      name: '전가산기',
      desc: 'S = A ⊕ B ⊕ Cin, Cout = A·B + Cin·(A ⊕ B)',
      data: make([
        ['c1', 'INPUT', 60, 80, { label: 'A', value: 0 }],
        ['c2', 'INPUT', 60, 160, { label: 'B', value: 0 }],
        ['c3', 'INPUT', 60, 300, { label: 'Cin', value: 0 }],
        ['c4', 'XOR', 240, 100],
        ['c5', 'AND', 240, 200],
        ['c6', 'XOR', 420, 120],
        ['c7', 'AND', 420, 260],
        ['c8', 'OR', 580, 240],
        ['c9', 'OUTPUT', 720, 120, { label: 'S' }],
        ['c10', 'OUTPUT', 720, 240, { label: 'Cout' }]
      ], [
        ['c1.out', 'c4.in0'], ['c2.out', 'c4.in1'],
        ['c1.out', 'c5.in0'], ['c2.out', 'c5.in1'],
        ['c4.out', 'c6.in0'], ['c3.out', 'c6.in1'],
        ['c4.out', 'c7.in0'], ['c3.out', 'c7.in1'],
        ['c5.out', 'c8.in0'], ['c7.out', 'c8.in1'],
        ['c6.out', 'c9.in'], ['c8.out', 'c10.in']
      ])
    },
    {
      name: '2:1 멀티플렉서',
      desc: 'S = 0이면 Y = I0, S = 1이면 Y = I1',
      data: make([
        ['c1', 'INPUT', 80, 80, { label: 'I0', value: 0 }],
        ['c2', 'INPUT', 80, 300, { label: 'I1', value: 0 }],
        ['c3', 'INPUT', 80, 200, { label: 'S', value: 0 }],
        ['c4', 'NOT', 180, 160],
        ['c5', 'AND', 360, 80],
        ['c6', 'AND', 360, 280],
        ['c7', 'OR', 520, 200],
        ['c8', 'OUTPUT', 680, 200, { label: 'Y' }]
      ], [
        ['c3.out', 'c4.in0'],
        ['c1.out', 'c5.in0'], ['c4.out', 'c5.in1'],
        ['c3.out', 'c6.in0'], ['c2.out', 'c6.in1'],
        ['c5.out', 'c7.in0'], ['c6.out', 'c7.in1'],
        ['c7.out', 'c8.in']
      ])
    },
    {
      name: 'SR 래치 (NOR)',
      desc: 'S = 1 → Q = 1(셋), R = 1 → Q = 0(리셋), 둘 다 0이면 이전 값 유지',
      data: make([
        ['c1', 'INPUT', 80, 100, { label: 'R', value: 0 }],
        ['c2', 'INPUT', 80, 260, { label: 'S', value: 0 }],
        ['c3', 'NOR', 260, 100],
        ['c4', 'NOR', 260, 240],
        ['c5', 'OUTPUT', 460, 100, { label: 'Q' }],
        ['c6', 'OUTPUT', 460, 240, { label: 'Qn' }]
      ], [
        ['c1.out', 'c3.in0'], ['c4.out', 'c3.in1'],
        ['c3.out', 'c4.in0'], ['c2.out', 'c4.in1'],
        ['c3.out', 'c5.in'], ['c4.out', 'c6.in']
      ])
    },
    {
      name: '2비트 카운터 (JK)',
      desc: 'EN = 1이면 클록마다 Q1 Q0가 00 → 01 → 10 → 11 → 00',
      data: make([
        ['c1', 'INPUT', 60, 100, { label: 'EN', value: 1 }],
        ['c2', 'CLOCK', 60, 300, { period: 1000 }],
        ['c3', 'JK_FF', 220, 100],
        ['c4', 'JK_FF', 420, 100],
        ['c5', 'OUTPUT', 320, 220, { label: 'Q0' }],
        ['c6', 'OUTPUT', 600, 100, { label: 'Q1' }]
      ], [
        ['c1.out', 'c3.J'], ['c1.out', 'c3.K'], ['c2.out', 'c3.CLK'],
        ['c3.Q', 'c4.J'], ['c3.Q', 'c4.K'], ['c2.out', 'c4.CLK'],
        ['c3.Q', 'c5.in'], ['c4.Q', 'c6.in']
      ])
    },
    {
      name: 'D 플립플롭 동작',
      desc: '클록 상승 에지에서만 Q가 D 값을 따라감 (⏭ 한 단계로 확인)',
      data: make([
        ['c1', 'INPUT', 100, 100, { label: 'D', value: 0 }],
        ['c2', 'CLOCK', 100, 200, { period: 2000 }],
        ['c3', 'D_FF', 260, 100],
        ['c4', 'OUTPUT', 420, 100, { label: 'Q' }],
        ['c5', 'OUTPUT', 420, 160, { label: 'Qn' }]
      ], [
        ['c1.out', 'c3.D'], ['c2.out', 'c3.CLK'],
        ['c3.Q', 'c4.in'], ['c3.Qn', 'c5.in']
      ])
    }
  ];

  LS.examples = list;
})(window.LogicSim);
