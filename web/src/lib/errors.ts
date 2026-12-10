import {
  BaseError,
  ContractFunctionRevertedError,
  UserRejectedRequestError,
} from "viem";

/** Turns wallet / RPC / revert errors into one sentence a user can act on. */
export function explain(error: unknown): string {
  if (!(error instanceof Error)) return "Something went wrong. Try again.";

  const msg = error.message;

  // MetaMask won't add a network whose RPC URL another saved network already uses.
  const dup = /same RPC endpoint as existing network for chain \w+ \('([^']*)'\)/.exec(msg);
  if (dup) {
    return `Your wallet already has a network ("${dup[1]}") using the same RPC address. Edit or remove that network in your wallet, then try again.`;
  }

  // viem BaseError with walkable error chain
  const baseError = error as BaseError & { walk?: (fn: (e: unknown) => boolean) => unknown };
  if (baseError.walk) {
    if (baseError.walk((e) => e instanceof UserRejectedRequestError)) {
      return "You cancelled the request in your wallet. Nothing was sent.";
    }
    const revert = baseError.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const name = (revert as unknown as { errorName?: string }).errorName;
      if (name === "AlreadyPaid") return "This invoice is already paid. Start a new invoice.";
      if (name === "ZeroAmount") return "The amount must be more than zero.";
      const reason = (revert as unknown as { reason?: string }).reason ?? "";
      if (/invalid signature/i.test(reason)) {
        return "The signature doesn't match this invoice or amount. Sign again.";
      }
      if (/expired/i.test(reason)) {
        return "Your signature expired before it was submitted. Nothing was charged. Sign again.";
      }
      if (/exceeds balance|insufficient/i.test(reason)) {
        return "Not enough tUSD8 in your wallet for this invoice.";
      }
      if (/allowance/i.test(reason)) {
        return "The approval is lower than the invoice total. Approve again.";
      }
      if (reason) return reason;
    }
    if (/insufficient funds/i.test(msg)) {
      return "Not enough tQDAY for gas. Get some from the faucet, or use Gasless mode.";
    }
    return (baseError as unknown as { shortMessage?: string }).shortMessage ?? msg;
  }

  return msg;
}
