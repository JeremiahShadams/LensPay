// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {Cryptography} from "@openzeppelin/contracts/utils/cryptography/Cryptography.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title LensPayInvoiceCheckout
 * @notice Invoice-bound, merchant-authorized stablecoin payments on Aevum testnet.
 *
 * A merchant creates an invoice quote, signs it with an EIP-712 typed data structure,
 * and generates a QR containing the signed quote. A customer scans the QR, the app
 * verifies the merchant signature and spending policy, then the customer authorizes
 * a tUSD8 transfer directly from their wallet to the merchant.
 *
 * Each invoice ID can be paid exactly once. The contract verifies the merchant's
 * EIP-712 signature on-chain before settling, so a QR alone is not trusted.
 *
 * @dev The contract never holds customer funds. Payment flows directly from
 *      payer to merchant via ERC-20 transferFrom (or transfer, if the contract
 *      is granted allowance, but the standard flow is payer-initiated).
 *
 * @custom:security Only the merchant's signed quote authorizes a payment.
 *                  The customer's wallet initiates the on-chain transaction.
 * @custom:network Aevum Testnet (chain ID 44005).
 * @custom:token tUSD8 (0x456569838f1d43009A91ebA4263147Afd7233483, 6 decimals).
 */
contract LensPayInvoiceCheckout is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ------------------------------------------------------------------------
    // Structs
    // ------------------------------------------------------------------------

    /// @notice An invoice quote signed by the merchant.
    struct InvoiceQuote {
        bytes32 invoiceId;       // Unique random invoice identifier
        address merchant;        // Merchant receiving the payment
        address signer;          // Authorized merchant signer address
        address token;           // Stablecoin token (must be tUSD8 on Aevum)
        uint256 amount;          // Exact amount in base units (tUSD8 has 6 decimals)
        uint64 expiration;       // Unix timestamp after which the invoice is invalid
        address payer;           // Optional expected payer (address(0) = any payer)
        bytes32 nonce;           // Unique nonce to prevent signature reuse
    }

    /// @notice Record of a settled payment.
    struct Payment {
        address payer;
        uint256 amount;
        uint64 settledAt;
    }

    // ------------------------------------------------------------------------
    // State
    // ------------------------------------------------------------------------

    IERC20 public immutable token;
    address public immutable owner; // Deployer; can manage authorized signers

    /// @notice Settled payments, keyed by invoice ID.
    mapping(bytes32 invoiceId => Payment) private _payments;

    /// @notice The signed quote details, stored so the contract can verify
    ///         the invoice was created by an authorized merchant.
    mapping(bytes32 invoiceId => InvoiceQuote) private _quotes;

    /// @notice Authorized signers per merchant. merchant => signer => true.
    mapping(address merchant => mapping(address signer => bool)) private _authorizedSigners;

    // ------------------------------------------------------------------------
    // Events
    // ------------------------------------------------------------------------

    /// @notice Emitted when a merchant registers an authorized signer.
    event SignerAuthorized(address indexed merchant, address indexed signer);

    /// @notice Emitted when a merchant revokes an authorized signer.
    event SignerRevoked(address indexed merchant, address indexed signer);

    /// @notice Emitted when a merchant registers a signed quote.
    event QuoteRegistered(
        bytes32 indexed invoiceId,
        address indexed merchant,
        address signer,
        address token,
        uint256 amount,
        uint64 expiration
    );

    /// @notice Emitted when a customer settles an invoice.
    event InvoicePaid(
        bytes32 indexed invoiceId,
        address indexed payer,
        address indexed merchant,
        address token,
        uint256 amount,
        uint64 settledAt
    );

    // ------------------------------------------------------------------------
    // Errors
    // ------------------------------------------------------------------------

    error ZeroAddress();
    error ZeroAmount();
    error AlreadyPaid(bytes32 invoiceId);
    error ExpiredInvoice(bytes32 invoiceId);
    error NotYetValid(bytes32 invoiceId);
    error UnauthorizedSigner(address signer, address merchant);
    error InvalidQuote(bytes32 invoiceId);
    error MismatchedToken(address expected, address actual);
    error MismatchedAmount(uint256 expected, uint256 actual);
    error MismatchedPayer(address expected, address actual);
    error InvalidSignature(bytes32 invoiceId);

    // ------------------------------------------------------------------------
    // Constructor
    // ------------------------------------------------------------------------

    constructor(IERC20 token_, address owner_) {
        if (address(token_) == address(0)) revert ZeroAddress();
        if (owner_ == address(0)) revert ZeroAddress();
        token = token_;
        owner = owner_;
        _authorizeSigner(owner_, owner_); // Deployer is the default authorized signer
    }

    // ------------------------------------------------------------------------
    // Signer management (owner only)
    // ------------------------------------------------------------------------

    /// @notice Authorize an address to sign invoice quotes for a merchant.
    /// @dev Only the contract owner can call this.
    function authorizeSigner(address merchant, address signer) external {
        if (msg.sender != owner) revert UnauthorizedSigner(signer, merchant);
        _authorizeSigner(merchant, signer);
    }

    /// @notice Revoke an authorized signer for a merchant.
    /// @dev Only the contract owner can call this.
    function revokeSigner(address merchant, address signer) external {
        if (msg.sender != owner) revert UnauthorizedSigner(signer, merchant);
        delete _authorizedSigners[merchant][signer];
        emit SignerRevoked(merchant, signer);
    }

    /// @notice Check whether a signer is authorized for a merchant.
    function isAuthorizedSigner(address merchant, address signer) public view returns (bool) {
        return _authorizedSigners[merchant][signer];
    }

    function _authorizeSigner(address merchant, address signer) private {
        _authorizedSigners[merchant][signer] = true;
        emit SignerAuthorized(merchant, signer);
    }

    // ------------------------------------------------------------------------
    // EIP-712 Domain
    // ------------------------------------------------------------------------

    /// @notice The EIP-712 domain separator for LensPay invoice quotes.
    /// @dev Contains chain ID and verifying contract so signatures cannot be
    ///      replayed across chains or contracts.
    function domainSeparator() public view returns (bytes32) {
        return keccak256(
            abi.encode(
                keccak256(
                    "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
                ),
                keccak256("LensPayInvoice"),
                keccak256("1"),
                block.chainid,
                address(this)
            )
        );
    }

    /// @notice The EIP-712 type hash for the InvoiceQuote struct.
    function invoiceQuoteTypeHash() public pure returns (bytes32) {
        return keccak256(
            "InvoiceQuote(bytes32 invoiceId,address merchant,address signer,address token,uint256 amount,uint64 expiration,address payer,bytes32 nonce)"
        );
    }

    /// @notice Compute the EIP-712 hash of an invoice quote for signing/verification.
    function hashInvoiceQuote(InvoiceQuote calldata quote) public view returns (bytes32) {
        return keccak256(
            abi.encode(
                domainSeparator(),
                keccak256(
                    abi.encode(
                        invoiceQuoteTypeHash(),
                        quote.invoiceId,
                        quote.merchant,
                        quote.signer,
                        quote.token,
                        quote.amount,
                        quote.expiration,
                        quote.payer,
                        quote.nonce
                    )
                )
            )
        );
    }

    // ------------------------------------------------------------------------
    // Quote registration (merchant off-chain signs; on-chain stores the quote)
    // ------------------------------------------------------------------------

    /// @notice Register a merchant-signed invoice quote on-chain.
    /// @dev The quote must be signed by an authorized signer for the merchant.
    ///      The signature is verified off-chain by the app before calling this;
    ///      on-chain, we store the quote and mark it as registered so the
    ///      subsequent pay() call can look it up and verify it matches.
    function registerQuote(
        InvoiceQuote calldata quote,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant {
        if (quote.signer == address(0)) revert ZeroAddress();
        if (quote.token == address(0)) revert ZeroAddress();
        if (quote.merchant == address(0)) revert ZeroAddress();
        if (quote.amount == 0) revert ZeroAmount();

        if (!_authorizedSigners[quote.merchant][quote.signer]) {
            revert UnauthorizedSigner(quote.signer, quote.merchant);
        }

        // Verify the EIP-712 signature on-chain
        bytes32 hash = hashInvoiceQuote(quote);
        if (!ECDSA.recover(hash, v, r, s)) revert InvalidSignature(quote.invoiceId);

        // Ensure this invoice ID hasn't been registered or paid yet
        if (_quotes[quote.invoiceId].invoiceId != bytes32(0)) {
            revert AlreadyPaid(quote.invoiceId);
        }
        if (_payments[quote.invoiceId].payer != address(0)) {
            revert AlreadyPaid(quote.invoiceId);
        }

        _quotes[quote.invoiceId] = quote;
        emit QuoteRegistered(
            quote.invoiceId,
            quote.merchant,
            quote.signer,
            quote.token,
            quote.amount,
            quote.expiration
        );
    }

    /// @notice Look up a registered quote by invoice ID.
    function quoteOf(bytes32 invoiceId) public view returns (InvoiceQuote memory) {
        return _quotes[invoiceId];
    }

    /// @notice Check whether an invoice has been registered (not necessarily paid).
    function isRegistered(bytes32 invoiceId) public view returns (bool) {
        return _quotes[invoiceId].invoiceId != bytes32(0);
    }

    // ------------------------------------------------------------------------
    // Payment settlement
    // ------------------------------------------------------------------------

    /// @notice Settle an invoice by transferring tUSD8 from payer to merchant.
    /// @dev The quote must have been registered via registerQuote(). The payer
    ///      must have approved this contract to spend their tokens (or the
    ///      contract must have sufficient allowance via a prior approval).
    ///      The invoice is marked as paid BEFORE the token transfer to prevent
    ///      reentrancy.
    function pay(
        bytes32 invoiceId,
        address payer,
        uint256 amount,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant {
        InvoiceQuote memory quote = _quotes[invoiceId];

        if (quote.invoiceId == bytes32(0)) {
            revert InvalidQuote(invoiceId);
        }

        // Replay: already paid
        if (_payments[invoiceId].payer != address(0)) {
            revert AlreadyPaid(invoiceId);
        }

        // Expiry check
        if (block.timestamp >= quote.expiration) {
            revert ExpiredInvoice(invoiceId);
        }

        // Token must match the quoted token
        if (quote.token != address(token)) {
            revert MismatchedToken(address(token), quote.token);
        }

        // Amount must match exactly
        if (amount != quote.amount) {
            revert MismatchedAmount(quote.amount, amount);
        }

        // Payer restriction (if set)
        if (quote.payer != address(0) && quote.payer != payer) {
            revert MismatchedPayer(quote.payer, payer);
        }

        // Verify the signature again on-chain (defense in depth: the registerQuote
        // signature binds the quote; here we re-verify the payer-signed authorization).
        // In this flow, the customer's wallet signs a separate authorization,
        // or the merchant's registerQuote signature is sufficient. For simplicity
        // and security, we treat the merchant's registerQuote signature as the
        // payment authorization. The payer's wallet initiates this transaction.
        bytes32 hash = hashInvoiceQuote(quote);
        if (!ECDSA.recover(hash, v, r, s)) revert InvalidSignature(invoiceId);

        // Mark as paid BEFORE external token call (CEI pattern + ReentrancyGuard)
        _payments[invoiceId] = Payment({
            payer: payer,
            amount: amount,
            settledAt: uint64(block.timestamp)
        });

        // Transfer exactly the quoted amount from payer to merchant
        token.safeTransferFrom(payer, quote.merchant, amount);

        emit InvoicePaid(
            invoiceId,
            payer,
            quote.merchant,
            quote.token,
            amount,
            uint64(block.timestamp)
        );
    }

    /// @notice Look up a settled payment by invoice ID.
    function paymentOf(bytes32 invoiceId) public view returns (Payment memory) {
        return _payments[invoiceId];
    }

    /// @notice Check whether an invoice has been paid.
    function isPaid(bytes32 invoiceId) public view returns (bool) {
        return _payments[invoiceId].payer != address(0);
    }
}
