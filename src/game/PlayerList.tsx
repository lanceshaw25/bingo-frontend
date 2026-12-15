interface PlayerListProps {
  players: string[]
  disqualified: string[]
  /** This browser's player, to label "(you)". */
  you: string
  winner: string | null
}

export function PlayerList({ players, disqualified, you, winner }: PlayerListProps) {
  return (
    <section>
      <h3>Players</h3>
      <ul className="players">
        {/* Names are unique in a game (ignoring case), so they make good keys. */}
        {players.map((name) => (
          <li key={name} className={disqualified.includes(name) ? 'disqualified' : undefined}>
            {name}
            {name === you && ' (you)'}
            {name === winner && ' 🏆'}
            {disqualified.includes(name) && ' (disqualified)'}
          </li>
        ))}
      </ul>
    </section>
  )
}
