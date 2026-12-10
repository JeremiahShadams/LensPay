// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {LensPayInvoiceCheckout} from "../src/LensPayInvoiceCheckout.sol";

/**
 * @title Deploy
 * @notice Deploys LensPayInvoiceCheckout to Aevum testnet or a local fork.
 *
 * Usage:
 *   # Deploy to Aevum testnet (requires funded keystore account)
 *   forge script script/Deploy.s.sol --rpc-url https://rpc-test.qday.info \
 *     --account aevum-deployer --broadcast --legacy
 *
 *   # Deploy to local fork
 *   forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8555 --broadcast
 */
contract Deploy is Script {
    function run() external {
        address token = address(0x456569838f1d43009A91ebA4263147Afd7233483); // tUSD8 on Aevum
        address owner = msg.sender; // Deployer is the default authorized signer

        LensPayInvoiceCheckout checkout = new LensPayInvoiceCheckout(
            IERC20(token),
            owner
        );

        // Authorize the deployer as a signer for themselves (already done in constructor)
        // Additional merchant signers can be authorized via checkout.authorizeSigner()

        console.log("Deployed LensPayInvoiceCheckout to: %s", address(checkout));
        console.log("Token (tUSD8): %s", token);
        console.log("Owner/Authorized Signer: %s", owner);
    }
}
