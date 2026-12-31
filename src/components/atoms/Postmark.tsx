import "./Postmark.css"

interface PostmarkProps {
  city: string
  country: string
  date: string
}

const CENTER = 40
const RADIUS = 38
/** Where the waves set off, from top to bottom. Each one touches the ring, and leaves the city free. */
const waves = [23, 34.5, 46, 57.5].map((y) => ({
  y,
  x: (CENTER + Math.sqrt(RADIUS ** 2 - (y - CENTER) ** 2)).toFixed(1),
}))

/** The mark that a post office leaves on a stamp: where and when. Decorative. */
export function Postmark({ city, country, date }: PostmarkProps) {
  return (
    <svg aria-hidden="true" className="postmark" viewBox="0 0 150 80">
      <circle cx={CENTER} cy={CENTER} r={RADIUS} />
      <circle cx={CENTER} cy={CENTER} r="26" />
      <path d="M 10.5 40 a 29.5 29.5 0 0 1 59 0" id="postmark-top" stroke="none" />
      <path d="M 5 40 a 35 35 0 0 0 70 0" id="postmark-bottom" stroke="none" />
      <text>
        <textPath href="#postmark-top" startOffset="50%">
          {city}
        </textPath>
      </text>
      <text>
        <textPath href="#postmark-bottom" startOffset="50%">
          {country}
        </textPath>
      </text>
      <text x={CENTER} y="43">
        {date}
      </text>
      {waves.map(({ x, y }) => (
        <path d={`M ${x} ${y} q 6 -6 12 0 t 12 0 t 12 0`} key={y} />
      ))}
    </svg>
  )
}
