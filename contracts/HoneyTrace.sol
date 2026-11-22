// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IHoneyTrace} from "./interfaces/IHoneyTrace.sol";

abstract contract HoneyTrace is IHoneyTrace {
    address public admin;
    mapping(address => Role) public override roles;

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

    function _checkTarget(address account) private view {
        if (account == address(0)) revert InvalidAddress();
        if (account == admin) revert AdminRoleProtected();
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
}