const noteFrequencies = {
  rotate: [380],
  drop: [280],
  match: [523, 784],
  win: [523, 659, 784, 1046],
};

let audioContext: AudioContext | undefined;

export function playChime(sound: keyof typeof noteFrequencies): void {
  if (!window.AudioContext) return;

  const context = (audioContext ??= new AudioContext());
  if (context.state === "suspended") void context.resume();

  const notes = noteFrequencies[sound];
  const duration = notes.length > 1 ? 0.48 : 0.12;
  const pitchDecay = notes.length > 1 ? 0.995 : 0.47;

  notes.forEach((frequency, noteIndex) => {
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    const startTime = context.currentTime + noteIndex * 0.105;
    const endTime = startTime + duration;

    oscillator.frequency.setValueAtTime(frequency, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * pitchDecay, endTime);

    volume.gain.setValueAtTime(0, startTime);
    volume.gain.linearRampToValueAtTime(0.12, startTime + 0.004);
    volume.gain.exponentialRampToValueAtTime(0.0001, endTime);

    oscillator.connect(volume).connect(context.destination);
    oscillator.start(startTime);
    oscillator.stop(endTime);
  });
}
