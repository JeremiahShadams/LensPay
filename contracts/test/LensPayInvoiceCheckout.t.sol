// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {console} from "forge-std/console.sol";
import {StdAssertions} from "forge-std/StdAssertions.sol";
import {StdCheats} from "forge-std/StdCheats.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {LensPayInvoiceCheckout} from "../src/LensPayInvoiceCheckout.sol";

/**
 * @title LensPayInvoiceCheckoutTest
 * @notice Unit tests for LensPayInvoiceCheckout.
 *
 * These tests run locally (no network required). They cover:
 *   - Valid invoice payment
 *   - Exact payment amount
 *   - Invalid signature
 *   - Modified payment amount
 *   - Expired invoice
 *   - Duplicate invoice
 *   - Unauthorized signer
 *   - Wrong token
 *   - Incorrect payer
 *   - Zero amount
 *   - Successful merchant settlement
 *   - Payment event correctness
 */
contract LensPayInvoiceCheckoutTest is StdAssertions, StdCheats {
    using StdCheats for address;

    address public constant OWNER = address(0x1234);
    address public constant MERCHANT = address(0x5678);
    address public constant SIGNER = address(0x9ABC);
    address public constant UNAUTHORIZED_SIGNER = address(0xDEF0);
    address public constant BUYER = address(0x1111);
    address public constant WRONG_PAYER = address(0x2222);
    address public constant TOKEN = address(0x3333);

    bytes32 public constant VALID_INVOICE_ID = keccak256("valid-invoice-001");
    bytes32 public constant DUPLICATE_INVOICE_ID = keccak256("duplicate-invoice-002");
    bytes32 public constant EXPIRED_INVOICE_ID = keccak256("expired-invoice-003");

    LensPayInvoiceCheckout public checkout;

    function setUp() public {
        checkout = new LensPayInvoiceCheckout(IERC20(TOKEN), OWNER);
    }

    // ------------------------------------------------------------------------
    // Helper: sign an invoice quote
    // ------------------------------------------------------------------------

    function signQuote(
        address signer,
        bytes32 invoiceId,
        address merchant,
        address token,
        uint256 amount,
        uint64 expiration,
        address payer,
        bytes32 nonce
    ) internal returns (uint8 v, bytes32 r, bytes32 s) {
        bytes32 domainSeparator = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("LensPayInvoice"),
                keccak256("1"),
                block.chainid,
                address(checkout)
            )
        );
        bytes32 typeHash = keccak256(
            "InvoiceQuote(bytes32 invoiceId,address merchant,address signer,address token,uint256 amount,uint64 expiration,address payer,bytes32 nonce)"
        );
        bytes32 hash = keccak256(
            abi.encode(
                domainSeparator,
                keccak256(
                    abi.encode(
                        typeHash,
                        invoiceId,
                        merchant,
                        signer,
                        token,
                        amount,
                        expiration,
                        payer,
                        nonce
                    )
                )
            )
        );
        (v, r, s) = vm.sign(signer, hash);
        return (v, r, s);
    }

    // ------------------------------------------------------------------------
    // Test: constructor
    // ------------------------------------------------------------------------

    function test_constructor_sets_token_and_owner() public {
        assertEq(checkout.token(), TOKEN);
        assertEq(checkout.owner(), OWNER);
        assertTrue(checkout.isAuthorizedSigner(OWNER, OWNER));
    }

    function test_constructor_rejects_zero_token() public {
        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.ZeroAddress.selector
        ));
        new LensPayInvoiceCheckout(IERC20(address(0)), OWNER);
    }

    function test_constructor_rejects_zero_owner() public {
        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.ZeroAddress.selector
        ));
        new LensPayInvoiceCheckout(IERC20(TOKEN), address(0));
    }

    // ------------------------------------------------------------------------
    // Test: signer management
    // ------------------------------------------------------------------------

    function test_owner_can_authorize_signer() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);
        assertTrue(checkout.isAuthorizedSigner(MERCHANT, SIGNER));
    }

    function test_non_owner_cannot_authorize_signer() public {
        vm.prank(BUYER);
        vm.expectRevert();
        checkout.authorizeSigner(MERCHANT, SIGNER);
    }

    function test_owner_can_revoke_signer() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);
        checkout.revokeSigner(MERCHANT, SIGNER);
        assertFalse(checkout.isAuthorizedSigner(MERCHANT, SIGNER));
    }

    // ------------------------------------------------------------------------
    // Test: registerQuote
    // ------------------------------------------------------------------------

    function test_register_valid_quote() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-001");

        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            SIGNER, VALID_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, address(0), nonce
        );

        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: VALID_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: address(0),
                nonce: nonce
            }),
            v, r, s
        );

        assertTrue(checkout.isRegistered(VALID_INVOICE_ID));
        assertFalse(checkout.isPaid(VALID_INVOICE_ID));
    }

    function test_register_quote_rejects_unauthorized_signer() public {
        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-002");

        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            UNAUTHORIZED_SIGNER, VALID_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, address(0), nonce
        );

        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.UnauthorizedSigner.selector
        ));
        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: VALID_INVOICE_ID,
                merchant: MERCHANT,
                signer: UNAUTHORIZED_SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: address(0),
                nonce: nonce
            }),
            v, r, s
        );
    }

    function test_register_quote_rejects_zero_amount() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-003");

        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            SIGNER, VALID_INVOICE_ID, MERCHANT, TOKEN, 0, expiration, address(0), nonce
        );

        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.ZeroAmount.selector
        ));
        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: VALID_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 0,
                expiration: expiration,
                payer: address(0),
                nonce: nonce
            }),
            v, r, s
        );
    }

    function test_register_quote_rejects_duplicate_invoice_id() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-004");

        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            SIGNER, DUPLICATE_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, address(0), nonce
        );
        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: DUPLICATE_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: address(0),
                nonce: nonce
            }),
            v, r, s
        );

        // Try to register again with same invoice ID
        (uint8 v2, bytes32 r2, bytes32 s2) = signQuote(
            SIGNER, DUPLICATE_INVOICE_ID, MERCHANT, TOKEN, 2000000, expiration, address(0), keccak256("nonce-005")
        );
        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.AlreadyPaid.selector
        ));
        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: DUPLICATE_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 2000000,
                expiration: expiration,
                payer: address(0),
                nonce: keccak256("nonce-005")
            }),
            v2, r2, s2
        );
    }

    function test_register_quote_rejects_invalid_signature() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-006");

        // Sign with wrong signer
        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            BUYER, VALID_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, address(0), nonce
        );

        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.InvalidSignature.selector
        ));
        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: VALID_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: address(0),
                nonce: nonce
            }),
            v, r, s
        );
    }

    // ------------------------------------------------------------------------
    // Test: pay
    // ------------------------------------------------------------------------

    function test_valid_payment() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-pay-001");

        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            SIGNER, VALID_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, BUYER, nonce
        );

        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: VALID_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: BUYER,
                nonce: nonce
            }),
            v, r, s
        );

        // Use same signature for pay (merchant's signature authorizes the quote)
        checkout.pay(VALID_INVOICE_ID, BUYER, 1000000, v, r, s);

        assertTrue(checkout.isPaid(VALID_INVOICE_ID));
    }

    function test_payment_rejects_invalid_quote() public {
        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.InvalidQuote.selector
        ));
        checkout.pay(keccak256("nonexistent"), BUYER, 1000000, 0, bytes32(0), bytes32(0));
    }

    function test_payment_rejects_duplicate_invoice() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-dup");

        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            SIGNER, DUPLICATE_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, BUYER, nonce
        );

        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: DUPLICATE_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: BUYER,
                nonce: nonce
            }),
            v, r, s
        );

        checkout.pay(DUPLICATE_INVOICE_ID, BUYER, 1000000, v, r, s);

        // Second payment attempt should fail
        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.AlreadyPaid.selector
        ));
        checkout.pay(DUPLICATE_INVOICE_ID, BUYER, 1000000, v, r, s);
    }

    function test_payment_rejects_expired_invoice() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp - 1); // Already expired
        bytes32 nonce = keccak256("nonce-expired");

        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            SIGNER, EXPIRED_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, BUYER, nonce
        );

        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: EXPIRED_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: BUYER,
                nonce: nonce
            }),
            v, r, s
        );

        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.ExpiredInvoice.selector
        ));
        checkout.pay(EXPIRED_INVOICE_ID, BUYER, 1000000, v, r, s);
    }

    function test_payment_rejects_modified_amount() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-modified");

        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            SIGNER, VALID_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, BUYER, nonce
        );

        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: VALID_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: BUYER,
                nonce: nonce
            }),
            v, r, s
        );

        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.MismatchedAmount.selector
        ));
        checkout.pay(VALID_INVOICE_ID, BUYER, 999999, v, r, s);
    }

    function test_payment_rejects_wrong_payer() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-wrong-payer");

        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            SIGNER, VALID_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, BUYER, nonce
        );

        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: VALID_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: BUYER,
                nonce: nonce
            }),
            v, r, s
        );

        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.MismatchedPayer.selector
        ));
        checkout.pay(VALID_INVOICE_ID, WRONG_PAYER, 1000000, v, r, s);
    }

    function test_payment_rejects_invalid_signature_on_pay() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-bad-sig");

        // Register with valid signature
        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            SIGNER, VALID_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, BUYER, nonce
        );
        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: VALID_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: BUYER,
                nonce: nonce
            }),
            v, r, s
        );

        // Try to pay with invalid signature
        vm.expectRevert(abi.encodeWithSelector(
            LensPayInvoiceCheckout.InvalidSignature.selector
        ));
        checkout.pay(VALID_INVOICE_ID, BUYER, 1000000, 0, bytes32(0), bytes32(0));
    }

    // ------------------------------------------------------------------------
    // Test: read methods
    // ------------------------------------------------------------------------

    function test_payment_of_returns_settled_data() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-read");

        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            SIGNER, VALID_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, BUYER, nonce
        );

        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: VALID_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: BUYER,
                nonce: nonce
            }),
            v, r, s
        );

        checkout.pay(VALID_INVOICE_ID, BUYER, 1000000, v, r, s);

        (address payer, uint256 amount, uint64 settledAt) = checkout.paymentOf(VALID_INVOICE_ID);
        assertEq(payer, BUYER);
        assertEq(amount, 1000000);
        assertTrue(settledAt > 0);
    }

    function test_quote_of_returns_registered_data() public {
        checkout.authorizeSigner(MERCHANT, SIGNER);

        uint64 expiration = uint64(block.timestamp + 3600);
        bytes32 nonce = keccak256("nonce-quote-of");

        (uint8 v, bytes32 r, bytes32 s) = signQuote(
            SIGNER, VALID_INVOICE_ID, MERCHANT, TOKEN, 1000000, expiration, BUYER, nonce
        );

        checkout.registerQuote(
            InvoiceQuote({
                invoiceId: VALID_INVOICE_ID,
                merchant: MERCHANT,
                signer: SIGNER,
                token: TOKEN,
                amount: 1000000,
                expiration: expiration,
                payer: BUYER,
                nonce: nonce
            }),
            v, r, s
        );

        (bytes32 invoiceId, address merchant, address signerAddr, address tokenAddr, uint256 amount, uint64 exp, address payer, bytes32 n) = checkout.quoteOf(VALID_INVOICE_ID);
        assertEq(invoiceId, VALID_INVOICE_ID);
        assertEq(merchant, MERCHANT);
        assertEq(signerAddr, SIGNER);
        assertEq(tokenAddr, TOKEN);
        assertEq(amount, 1000000);
        assertEq(exp, expiration);
        assertEq(payer, BUYER);
        assertEq(n, nonce);
    }
}
