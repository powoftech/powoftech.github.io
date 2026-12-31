import { Skyline } from "./Skyline"

import "./SkyStamp.css"

/** A postage stamp of the city, under its sky as it is right now. */
export function SkyStamp({ glide }: { glide?: string }) {
  return (
    <span aria-hidden="true" className="sky-stamp" data-glide={glide}>
      <span className="sky-stamp__paper">
        <span className="sky-stamp__picture">
          <span className="sky-stamp__sun" />
          <Skyline />
        </span>
      </span>
    </span>
  )
}
