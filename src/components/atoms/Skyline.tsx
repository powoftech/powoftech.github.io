import "./Skyline.css"

const stars = "8 9 26 5 45 12 66 7 77 20 15 24 35 29 74 38 5 41 40 47 17 52 69 55".match(
  /\d+ \d+/g,
)!
const windows =
  "52 44 56 49 60 53 53 57 57 62 51 66 61 68 55 73 23 53 26 59 22 66 25 73 5 74 12 70 35 74 42 68 44 74 67 71 75 75".match(
    /\d+ \d+/g,
  )!
/** Dots of light, as one path. */
const dots = (places: readonly string[], shape: string) =>
  places.map((place) => `M${place}${shape}`).join("")

/** Bitexco tower with its landing deck, Landmark 81 with its spire, and the blocks around them. */
const city =
  "M0 80V71H9V66H16V80ZM17 80C16.5 66 18 53 22.5 43L25 40C29 51 31 66 30.5 80ZM27 55H36L34.5 57H28Z" +
  "M31 80V70H38V64H47V80ZM48 80V60H50V49H52.5V40H54.5V33H56L56.5 23L57 33H58.5V43H61V53H63.5V80ZM63 80V67H71V72H82V80Z"

/** Ho Chi Minh City across the Saigon River, in the colors of its sky. */
export function Skyline() {
  return (
    <svg className="skyline" preserveAspectRatio="xMidYMax slice" viewBox="0 0 82 102">
      <path className="skyline__stars" d={dots(stars, "h1v1h-1z")} />
      <path className="skyline__river" d="M0 80H82V102H0Z" />
      <path className="skyline__reflection" d={city} />
      <path className="skyline__city" d={city} />
      <path className="skyline__windows" d={dots(windows, "h1.3v1.9h-1.3z")} />
    </svg>
  )
}
