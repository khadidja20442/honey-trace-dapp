# contractService: Stage F mock adapter

The eleven public method names and argument order match `docs/interfaces/IHoneyTrace.sol`:

| Method | Arguments | Normalized frontend return |
|---|---|---|
| roles | account | Numeric role code |
| assignRole | account, role | `{ account, role }` |
| revokeRole | account | `{ account, role: 0 }` |
| batchCount | none | Decimal string |
| createBatch | hiveId, floralOrigin, location, quantityGrams, harvestedAt, photoCid | Batch |
| recordAnalysis | batchId, approved, certificateCid, note | Updated Batch |
| recordPackaging | batchId, note | Updated Batch |
| recordDistribution | batchId, note | Updated Batch |
| markForSale | batchId, note | Updated Batch |
| getBatch | batchId | Batch |
| getHistory | batchId | HistoryEntry[] |

All methods return Promises. IDs, quantities and timestamps in normalized objects are decimal strings. Role and status codes are small numbers. `listBatches()` is a frontend convenience method, not a new Solidity function.

`contractService` is the read-only client plus explicitly named demo helpers. `contractService.forAccount(address)` binds a simulated caller and returns the same eleven methods. It does not connect or impersonate a real wallet. This mock identity is separate from WalletContext/MetaMask.

The real adapter must preserve the frontend returns above. For writes it will submit the actual transaction, await confirmation, read BatchCreated when creating a batch, and normalize the updated chain data before resolving. Raw ethers transactions and bigint values must not leak into pages expecting these normalized objects. The mock does not invent receipts, hashes or blockchain events.

Mock errors have `code`, `message` and optional `details`. Permissions and state transitions are checked in the service as well as in the UI. Additional boundary errors such as malformed mock addresses or non-boolean analysis results are adapter validation errors, not a claim about custom Solidity errors.

Data is stored only under `honeytrace.mock.v1` in this browser origin. Reset replaces that one demo data set. If browser storage fails, the application reports that changes are only in memory. There is no automatic switch to a real contract or automatic fallback from a failed real transaction to a mock write.
