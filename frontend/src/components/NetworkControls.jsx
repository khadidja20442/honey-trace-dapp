import { ROLE_LABELS } from '../config/domain.js'
import { useContractSession } from '../hooks/useContractSession.js'
import { useWallet } from '../hooks/useWallet.js'
import { shortAddress } from '../utils/formatters.js'
import AppIcon from './AppIcon.jsx'

export default function NetworkControls() {
  const session = useContractSession()
  const wallet = useWallet()

  const {
    isDemo,
    account,
    accounts,
    role,
    roleStatus,
    transactionPending,
  } = session

  const busy =
    transactionPending ||
    wallet.pending ||
    wallet.checking

  const labels = {
    disconnected: 'Connect wallet',
    'wrong-network': 'Wrong wallet network',
    loading: 'Reading role…',
    error: 'Role unavailable',
    unassigned: 'No assigned role',
  }

  return (
    <div className="mock-controls">
      <div className="mock-controls-actions">
        <label htmlFor="data-source">
          <span>Data source</span>

          <select
            id="data-source"
            value={session.mode}
            disabled={busy}
            onChange={(event) =>
              session.setMode(event.target.value)
            }
          >
            <option value="blockchain">
              Blockchain
            </option>

            <option value="mock">
              Demo · local simulation
            </option>
          </select>
        </label>

        {isDemo ? (
          <>
            <label htmlFor="demo-actor">
              <span>Demo actor</span>

              <select
                id="demo-actor"
                value={account ?? ''}
                onChange={(event) =>
                  session.setAccount(
                    event.target.value || null,
                  )
                }
              >
                <option value="">
                  Visitor — read only
                </option>

                {accounts.map((actor) => (
                  <option
                    value={actor.address}
                    key={actor.address}
                  >
                    {actor.label} — {ROLE_LABELS[actor.role]}
                    {' '}
                    ({shortAddress(actor.address)})
                  </option>
                ))}
              </select>
            </label>

            <button
              className="button button-secondary demo-reset"
              type="button"
              aria-label="Reset demo data"
              title="Reset demo data"
              onClick={() => {
                if (
                  window.confirm(
                    'Reset the local demo? This does not change the blockchain.',
                  )
                ) {
                  session.resetDemo()
                }
              }}
            >
              <AppIcon name="reset" size={17} />
            </button>
          </>
        ) : (
          <>
            <label htmlFor="chain-network">
              <span>Network</span>

              <select
                id="chain-network"
                value={session.network}
                disabled={busy}
                onChange={(event) =>
                  session.setNetwork(event.target.value)
                }
              >
                {Object.entries(session.networks).map(
                  ([name, config]) => (
                    <option key={name} value={name}>
                      {config.label}
                    </option>
                  ),
                )}
              </select>
            </label>

            <div className="chain-role">
              <span>Contract role</span>

              <strong>
                {labels[roleStatus] || ROLE_LABELS[role]}
              </strong>
            </div>

            {session.wrongNetwork && (
              <button
                className="button button-primary"
                type="button"
                disabled={
                  busy ||
                  !session.networks[session.network].rpcUrl
                }
                onClick={() =>
                  void session.switchWalletNetwork()
                }
              >
                Switch wallet network
              </button>
            )}

            <button
              className="button button-secondary demo-reset"
              type="button"
              disabled={busy}
              aria-label="Refresh blockchain records"
              title="Refresh blockchain records"
              onClick={session.refresh}
            >
              <AppIcon name="reset" size={17} />
            </button>
          </>
        )}
      </div>

      {session.warning && (
        <p
          className="mock-storage-warning"
          role="alert"
        >
          {session.warning}
        </p>
      )}
    </div>
  )
}