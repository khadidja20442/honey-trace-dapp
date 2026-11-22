// SPDX-License-Identifier: MIT
pragma solidity >=0.8.24 <0.9.0;

/// @notice Proposed HoneyTrace integration interface v1.0.
/// @dev Declarations only. No business logic or deployment is included.
interface IHoneyTrace {
    enum Role { NONE, ADMIN, BEEKEEPER, LABORATORY, PROCESSOR, DISTRIBUTOR, RETAILER }
    enum BatchStatus { HARVESTED, ANALYZED, PACKAGED, DISTRIBUTED, FOR_SALE, REJECTED }

    struct Batch {
        uint256 id;
        string hiveId;
        string floralOrigin;
        string location;
        uint256 quantityGrams;
        uint256 harvestedAt;
        address createdBy;
        BatchStatus status;
        string photoCid;
        string certificateCid;
    }

    struct HistoryEntry {
        BatchStatus status;
        address actor;
        uint256 recordedAt;
        string note;
        string documentCid;
    }

    error Unauthorized(address caller, Role expectedRole);
    error InvalidAddress();
    error InvalidAssignableRole(Role role);
    error AdminRoleProtected();
    error RoleNotAssigned(address account);
    error RoleUnchanged(address account, Role role);
    error BatchNotFound(uint256 batchId);
    error InvalidStatus(uint256 batchId, BatchStatus expected, BatchStatus actual);
    error InvalidQuantity();
    error InvalidHarvestDate();
    error EmptyField(string field);

    event RoleChanged(address indexed account, Role previousRole, Role newRole, address indexed actor);
    event BatchCreated(uint256 indexed batchId, address indexed beekeeper, uint256 recordedAt);
    event BatchStatusChanged(
        uint256 indexed batchId,
        BatchStatus previousStatus,
        BatchStatus newStatus,
        address indexed actor,
        uint256 recordedAt,
        string note,
        string documentCid
    );

    function roles(address account) external view returns (Role role);
    function assignRole(address account, Role role) external;
    function revokeRole(address account) external;
    function batchCount() external view returns (uint256 count);

    function createBatch(
        string calldata hiveId,
        string calldata floralOrigin,
        string calldata location,
        uint256 quantityGrams,
        uint256 harvestedAt,
        string calldata photoCid
    ) external returns (uint256 batchId);

    function recordAnalysis(
        uint256 batchId,
        bool approved,
        string calldata certificateCid,
        string calldata note
    ) external;

    function recordPackaging(uint256 batchId, string calldata note) external;
    function recordDistribution(uint256 batchId, string calldata note) external;
    function markForSale(uint256 batchId, string calldata note) external;
    function getBatch(uint256 batchId) external view returns (Batch memory batch);
    function getHistory(uint256 batchId) external view returns (HistoryEntry[] memory history);
}
