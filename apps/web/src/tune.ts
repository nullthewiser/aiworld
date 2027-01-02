// A few soft notes, made here as they play, so there is no recording to license.
export function tune(notes: readonly number[], make: () => AudioContext = () => new AudioContext(), each = 0.25): () => void {
  let context: AudioContext;
  try {
    context = make();
  } catch {
    return () => undefined; // no sound on this device: the rest still plays
  }
  const quiet = context.createGain();
  quiet.gain.value = 0.08;
  quiet.connect(context.destination);
  const stop = () => { if (context.state !== 'closed') void context.close(); };
  notes.forEach((frequency, i) => {
    const note = context.createOscillator();
    note.frequency.value = frequency;
    note.connect(quiet);
    note.start(context.currentTime + i * each);
    note.stop(context.currentTime + (i + 1) * each);
    if (i === notes.length - 1) note.onended = stop;
  });
  return stop;
}
