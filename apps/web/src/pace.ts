// How fast the town moves and how often it is drawn, whatever the screen's refresh rate. No Vue or three.js here.

/** One step of the world, in milliseconds. */
const STEP = 1000 / 60;
/** After a pause (a hidden tab, a sleeping computer) the world carries on; it does not race to catch up. */
const CATCH_UP = 5;
/** While nothing is happening, every third step is drawn: 20 pictures a second. */
const RESTING = 3;
/** How many steps a change keeps the town drawing at full rate. */
const AWAKE = 60;

export function pace() {
  let last: number | undefined, owed = 0, awake = AWAKE, rested = 0;
  /** How many steps of the world are due at time `now`. */
  const steps = (now: number) => {
    // A hair over, so a screen at exactly 60 Hz is not short of a step through rounding.
    owed = Math.min(owed + (last === undefined ? STEP : now - last), STEP * CATCH_UP);
    last = now;
    const due = Math.floor(owed / STEP + 0.01);
    owed -= due * STEP;
    return due;
  };
  /** Something changed that should be seen smoothly. */
  const wake = () => { awake = AWAKE; };
  /** Whether to draw after `due` steps, given whether anything is moving. */
  const show = (due: number, moving: boolean) => {
    if (moving) wake();
    if (awake > 0) {
      awake -= due;
      return true;
    }
    rested += due;
    if (rested < RESTING) return false;
    rested = 0;
    return true;
  };
  return { steps, wake, show };
}
