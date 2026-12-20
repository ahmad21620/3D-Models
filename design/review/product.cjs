var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/Product.jsx
var Product_exports = {};
__export(Product_exports, {
  default: () => Product
});
module.exports = __toCommonJS(Product_exports);
var import_react = __toESM(require("react"), 1);

// src/model.js
var products = [
  ["Sola 60", "Pendant", 980, 600, 240, "Opaline glass / Brass", 2400, 24],
  ["Sola 80", "Pendant", 1180, 800, 285, "Opaline glass / Brass", 3200, 32],
  ["Vela", "Pendant", 680, 420, 360, "Lacquered steel", 1450, 16],
  ["Arco", "Floor", 980, 400, 1650, "Bronze / Steel", 1550, 18],
  ["Teca", "Wall", 520, 100, 320, "Brushed brass", 960, 12],
  ["Lume", "Table", 750, 350, 380, "Opaline glass / Brass", 850, 10]
].map(([name, type, price, width, height, material, lm, w], id) => ({ name, type, price, width, height, material, lm, w, id }));

// src/Product.jsx
function Product({ id, line = false }) {
  const k = (0, import_react.useId)().replaceAll(":", "");
  const p = products[id], f = (s) => line ? "none" : "url(#" + k + s + ")";
  const wire = "#292521", gold = f("brass"), opal = f("opal");
  const x = line ? 71 : 90;
  const [left, right, top, bottom] = [[19, 123, 50, 96], [11, 131, 48, 98], [40, 102, 37, 94], [74, 115, 9, 100], [62.5, 79.5, 26, 86], [38.5, 103.5, 16, 99]][id];
  return /* @__PURE__ */ import_react.default.createElement("svg", { className: "product", "aria-hidden": "true", viewBox: "0 0 180 128" }, /* @__PURE__ */ import_react.default.createElement("defs", null, /* @__PURE__ */ import_react.default.createElement("linearGradient", { id: k + "brass" }, /* @__PURE__ */ import_react.default.createElement("stop", { stopColor: "#472109" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: ".23", stopColor: "#bd7535" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: ".4", stopColor: "#ffeab8" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: ".56", stopColor: "#cb8133" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: ".84", stopColor: "#733608" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: "1", stopColor: "#a76422" })), /* @__PURE__ */ import_react.default.createElement("radialGradient", { id: k + "opal", cy: ".58", r: ".6" }, /* @__PURE__ */ import_react.default.createElement("stop", { stopColor: "#fffef9" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: ".68", stopColor: "#fff2df" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: "1", stopColor: "#ffd4aa" })), /* @__PURE__ */ import_react.default.createElement("linearGradient", { id: k + "black" }, /* @__PURE__ */ import_react.default.createElement("stop", { stopColor: "#141416" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: ".36", stopColor: "#494746" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: ".72", stopColor: "#161515" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: "1", stopColor: "#2b2521" })), /* @__PURE__ */ import_react.default.createElement("radialGradient", { id: k + "light" }, /* @__PURE__ */ import_react.default.createElement("stop", { stopColor: "#ffba6f", stopOpacity: ".8" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: ".7", stopColor: "#ffd4ac", stopOpacity: ".32" }), /* @__PURE__ */ import_react.default.createElement("stop", { offset: "1", stopColor: "#ffd4ac", stopOpacity: "0" }))), /* @__PURE__ */ import_react.default.createElement("g", { transform: "translate(" + x + " 0) scale(" + (line ? 0.71 : 1) + " " + (line ? 0.87 : 1) + ")", stroke: line ? "#151515" : "none", strokeWidth: line ? 1.5 : 0 }, id < 3 && /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("path", { d: "M0 0V60", stroke: wire, strokeWidth: "1.6" }), /* @__PURE__ */ import_react.default.createElement("rect", { x: "-7", y: "46", width: "14", height: "27", fill: id === 2 ? f("black") : gold })), id < 2 && /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, !line && /* @__PURE__ */ import_react.default.createElement("ellipse", { cy: "84", rx: "90", ry: "43", fill: f("light"), opacity: ".48" }), /* @__PURE__ */ import_react.default.createElement("ellipse", { cy: "84", rx: id ? 85 : 73, ry: id ? 29 : 26, fill: opal })), id === 2 && /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("path", { d: "M-9 42L-43 103Q0 112 43 103L9 42Z", fill: f("black") }), /* @__PURE__ */ import_react.default.createElement("ellipse", { cy: "103", rx: "42", ry: "5", fill: opal })), id === 3 && /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("path", { d: "M-59 111V60C-59 -6 33 -12 33 51", stroke: wire, strokeWidth: "2.6", fill: "none" }), /* @__PURE__ */ import_react.default.createElement("rect", { x: "-73", y: "109", width: "28", height: "6", rx: "2", fill: f("black") }), /* @__PURE__ */ import_react.default.createElement("path", { d: "M4 64C6 27 60 27 62 64Z", fill: f("black") }), /* @__PURE__ */ import_react.default.createElement("ellipse", { cx: "33", cy: "64", rx: "29", ry: "3", fill: opal })), id === 4 && /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, !line && /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("ellipse", { cy: "29", rx: "39", ry: "39", fill: f("light") }), /* @__PURE__ */ import_react.default.createElement("ellipse", { cy: "99", rx: "39", ry: "39", fill: f("light") })), /* @__PURE__ */ import_react.default.createElement("rect", { x: "-12", y: "30", width: "24", height: "68", rx: "2", fill: gold }), /* @__PURE__ */ import_react.default.createElement("ellipse", { cy: "98", rx: "12", ry: "2", fill: opal })), id === 5 && /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("rect", { x: "-18", y: "59", width: "36", height: "55", rx: "3", fill: gold }), /* @__PURE__ */ import_react.default.createElement("path", { d: "M-46 65A46 46 0 0 1 46 65Z", fill: opal }))), line && /* @__PURE__ */ import_react.default.createElement("g", { fontSize: "12", fontWeight: "600", fill: "currentColor" }, /* @__PURE__ */ import_react.default.createElement("path", { d: "M" + left + " 102v8m0-4H" + right + "m0 -4v8M134 " + top + "h8m-4 0V" + bottom + "m-4 0h8", stroke: "currentColor" }), /* @__PURE__ */ import_react.default.createElement("text", { x: (left + right) / 2, y: "125", textAnchor: "middle" }, "\xD8 ", p.width), /* @__PURE__ */ import_react.default.createElement("text", { x: "143", y: (top + bottom) / 2 + 4 }, p.height)));
}
