const def = (o: object, k: string, v: unknown) => {
  if (!(k in o)) Object.defineProperty(o, k, { value: v, writable: true, configurable: true });
};
def(Object, "hasOwn", (o: object, k: PropertyKey) => Object.prototype.hasOwnProperty.call(o, k));
function at(this: { length: number; [i: number]: unknown }, n: number) {
  n = Math.trunc(n) || 0;
  if (n < 0) n += this.length;
  return n < 0 || n >= this.length ? undefined : this[n];
}
def(Array.prototype, "at", at);
def(String.prototype, "at", at);
def(String.prototype, "replaceAll", function (this: string, s: string | RegExp, r: string) {
  return s instanceof RegExp ? this.replace(s, r) : this.split(s).join(r);
});
def(globalThis, "structuredClone", (v: unknown) => JSON.parse(JSON.stringify(v)));
export {};
