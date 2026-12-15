const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

test("le glissement de l'OBS reste stable même près du centre et après plusieurs mouvements", () => {
  function element() {
    return {
      style: {}, classList: { add() {} }, listeners: {}, children: [],
      appendChild(child) { this.children.push(child); },
      addEventListener(type, handler) { this.listeners[type] = handler; },
      setPointerCapture() {},
      getBoundingClientRect() { return { width: 240 }; },
    };
  }
  const window = {};
  const document = { createElement: element };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/vor/js/instruments.js"), "utf8"), { window, document });
  let instrument;
  const values = [];
  instrument = new window.Instruments.InstrumentVor(element(), {
    onObs(value) {
      values.push(value);
      instrument.maj({ obsDeg: value, indication: { deviationDeg: 0, flag: false } });
    },
  });
  const cible = instrument.cible;
  cible.listeners.pointerdown({ button: 0, pointerId: 1, clientY: 100, preventDefault() {} });
  cible.listeners.pointermove({ clientY: 90 });
  cible.listeners.pointermove({ clientY: 90 });
  cible.listeners.pointermove({ clientY: 100 });
  assert.deepEqual(values, [10, 10, 0]);
  cible.listeners.lostpointercapture();
  cible.listeners.pointermove({ clientY: 50 });
  assert.deepEqual(values, [10, 10, 0]);
});
