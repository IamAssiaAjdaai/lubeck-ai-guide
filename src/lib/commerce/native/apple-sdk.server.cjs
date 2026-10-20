// Keep CommonJS initialization inside the request. Apple's verifier imports
// jsrsasign, whose module initialization needs request-scoped entropy in workerd.
module.exports = function loadAppleSdk() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- eager ESM import runs SDK entropy initialization outside request scope.
  return require("@apple/app-store-server-library");
};
