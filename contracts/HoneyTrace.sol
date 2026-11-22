// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IHoneyTrace} from "./interfaces/IHoneyTrace.sol";

contract HoneyTrace is IHoneyTrace {
    address public admin;
    mapping(address => Role) public override roles;

    uint256 public override batchCount;
    mapping(uint256 => Batch) private _batches;
    mapping(uint256 => HistoryEntry[]) private _history;

    constructor() {
        admin = msg.sender;
        roles[msg.sender] = Role.ADMIN;
    }

    // --- Vérifications réutilisables ---
    modifier onlyRole(Role expected) {
        if (roles[msg.sender] != expected) {
            revert Unauthorized(msg.sender, expected);
        }
        _;
    }

    modifier batchExists(uint256 batchId) {
        if (batchId == 0 || batchId > batchCount) revert BatchNotFound(batchId);
        _;
    }

    function _checkTarget(address account) private view {
        if (account == address(0)) revert InvalidAddress();
        if (account == admin) revert AdminRoleProtected();
    }

    // Ajoute une ligne d'historique (réutilisée par toutes les étapes)
    function _record(
        uint256 batchId,
        BatchStatus status,
        string memory note,
        string memory documentCid
    ) private {
        _history[batchId].push(
            HistoryEntry({
                status: status,
                actor: msg.sender,
                recordedAt: block.timestamp,
                note: note,
                documentCid: documentCid
            })
        );
    }

    // Fait avancer un lot d'un état à un autre (réutilisée par toutes les étapes)
    function _advance(
        uint256 batchId,
        BatchStatus expected,
        BatchStatus next,
        string memory note,
        string memory documentCid
    ) private {
        BatchStatus previous = _batches[batchId].status;
        if (previous != expected) revert InvalidStatus(batchId, expected, previous);

        _batches[batchId].status = next;
        _record(batchId, next, note, documentCid);

        emit BatchStatusChanged(
            batchId, previous, next, msg.sender, block.timestamp, note, documentCid
        );
    }

    // --- Gestion des rôles ---
    function assignRole(address account, Role role) external onlyRole(Role.ADMIN) {
        _checkTarget(account);
        if (role == Role.NONE || role == Role.ADMIN) {
            revert InvalidAssignableRole(role);
        }
        Role previous = roles[account];
        if (previous == role) revert RoleUnchanged(account, role);

        roles[account] = role;
        emit RoleChanged(account, previous, role, msg.sender);
    }

    function revokeRole(address account) external onlyRole(Role.ADMIN) {
        _checkTarget(account);
        Role previous = roles[account];
        if (previous == Role.NONE) revert RoleNotAssigned(account);

        roles[account] = Role.NONE;
        emit RoleChanged(account, previous, Role.NONE, msg.sender);
    }

    // --- Lectures publiques ---
    function getBatch(uint256 batchId)
        external
        view
        batchExists(batchId)
        returns (Batch memory)
    {
        return _batches[batchId];
    }

    function getHistory(uint256 batchId)
        external
        view
        batchExists(batchId)
        returns (HistoryEntry[] memory)
    {
        return _history[batchId];
    }

    // --- Création d'un lot ---
    function createBatch(
        string calldata hiveId,
        string calldata floralOrigin,
        string calldata location,
        uint256 quantityGrams,
        uint256 harvestedAt,
        string calldata photoCid
    ) external onlyRole(Role.BEEKEEPER) returns (uint256 batchId) {
        if (bytes(hiveId).length == 0) revert EmptyField("hiveId");
        if (bytes(floralOrigin).length == 0) revert EmptyField("floralOrigin");
        if (bytes(location).length == 0) revert EmptyField("location");
        if (quantityGrams == 0) revert InvalidQuantity();
        if (harvestedAt == 0 || harvestedAt > block.timestamp) revert InvalidHarvestDate();

        batchCount++;
        batchId = batchCount;

        _batches[batchId].id = batchId;
        _batches[batchId].hiveId = hiveId;
        _batches[batchId].floralOrigin = floralOrigin;
        _batches[batchId].location = location;
        _batches[batchId].quantityGrams = quantityGrams;
        _batches[batchId].harvestedAt = harvestedAt;
        _batches[batchId].createdBy = msg.sender;
        _batches[batchId].status = BatchStatus.HARVESTED;
        _batches[batchId].photoCid = photoCid;

        _record(batchId, BatchStatus.HARVESTED, unicode"Création du lot", photoCid);

        emit BatchCreated(batchId, msg.sender, block.timestamp);
    }

    // --- Étapes du parcours ---
    function recordAnalysis(
        uint256 batchId,
        bool approved,
        string calldata certificateCid,
        string calldata note
    ) external onlyRole(Role.LABORATORY) batchExists(batchId) {
        if (approved) {
            if (bytes(certificateCid).length == 0) revert EmptyField("certificateCid");
        } else {
            if (bytes(note).length == 0) revert EmptyField("note");
        }

        _batches[batchId].certificateCid = certificateCid;
        _advance(
            batchId,
            BatchStatus.HARVESTED,
            approved ? BatchStatus.ANALYZED : BatchStatus.REJECTED,
            note,
            certificateCid
        );
    }

    function recordPackaging(uint256 batchId, string calldata note)
        external
        onlyRole(Role.PROCESSOR)
        batchExists(batchId)
    {
        _advance(batchId, BatchStatus.ANALYZED, BatchStatus.PACKAGED, note, "");
    }

    function recordDistribution(uint256 batchId, string calldata note)
        external
        onlyRole(Role.DISTRIBUTOR)
        batchExists(batchId)
    {
        _advance(batchId, BatchStatus.PACKAGED, BatchStatus.DISTRIBUTED, note, "");
    }

    function markForSale(uint256 batchId, string calldata note)
        external
        onlyRole(Role.RETAILER)
        batchExists(batchId)
    {
        _advance(batchId, BatchStatus.DISTRIBUTED, BatchStatus.FOR_SALE, note, "");
    }
}