import type { NamedReading } from '../../../authorityElements/authorityEndpoints'
import type { AuthorityRead } from '../hooks/useAuthorityRead'
import type { Say } from '../utils/say'

/**
 * How a reading ends, in words.
 * @param end - its end
 * @param say - the translator
 * @returns « souverain », « au-delà, on ne sait pas » or the loop's sentence
 */
function endWords(end: NamedReading['end'], say: Say): string {
  if (end === 'sovereign') return say('chainSovereign')
  if (end === 'unknown') return say('chainUnknown')
  return say('chainLoop')
}

/**
 * The chain under « Sous l'autorité de », read from the elements at the sheet's year: one line a reading — « duché de
 * Bretagne → royaume de France — souverain » —, every reading kept where the sources divide.
 * @param props - what is known of the chain, the translator
 * @param props.chain - the chain's read
 * @param props.say - the translator
 * @returns the chain, its read under way or failed, or nothing while there is nothing to read
 */
export function TerritoryChainLine({
  chain,
  say,
}: {
  chain: AuthorityRead<NamedReading[]>
  say: Say
}) {
  // The live region stays mounted, so a reader announces the chain when it changes
  return (
    <div aria-live="polite">
      {chain.kind === 'loading' && <p className="city-sheet__help">{say('chainLoading')}</p>}
      {chain.kind === 'failed' && (
        <p className="city-sheet__help city-sheet__help--error">{say('chainFailed')}</p>
      )}
      {chain.kind === 'read' && (
        <div className="city-sheet__chain">
          {chain.value.length > 1 && (
            <p className="city-sheet__chain-title">
              {say('chainReadings', { count: chain.value.length })}
            </p>
          )}
          <ul className="city-sheet__chain-links">
            {chain.value.map((reading) => (
              <li key={`${reading.territories.map(({ id }) => id).join('>')}|${reading.end}`}>
                {reading.territories.map(({ name }) => name).join(' → ')}
                <span
                  className={
                    reading.end === 'loop'
                      ? 'city-sheet__chain-end city-sheet__chain-end--loop'
                      : 'city-sheet__chain-end'
                  }
                >
                  {' — '}
                  {endWords(reading.end, say)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
