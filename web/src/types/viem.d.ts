// viem 2.58.10 has a packaging issue: package.json exports.types points to
// ./_types/index.d.ts which does not exist (only index.d.ts.map is present).
// This minimal declaration acknowledges the module exists without simulating
// specific type exports. Individual imports will be resolved as `any`.
declare module "viem";
declare module "viem/accounts";
