export type VoiceProblem = 'unsupported' | 'denied' | 'failed';

export class VoiceError extends Error {
  problem: VoiceProblem;
  constructor(problem: VoiceProblem) {
    super(problem);
    this.problem = problem;
  }
}

export interface Recording {
  stop: () => Promise<Blob>;
  cancel: () => void;
}

const OPEN_TIMEOUT = 60_000;
const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];

/** `onLevel` gets 0..1 while recording, so people can see the microphone hears them. */
export async function startRecording(onLevel: (level: number) => void): Promise<Recording> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    throw new VoiceError('unsupported');
  }
  let stream: MediaStream;
  try {
    stream = await openMicrophone();
  } catch (e) {
    const name = (e as DOMException).name;
    throw new VoiceError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'failed');
  }
  const stopMeter = meter(stream, onLevel);
  const release = () => {
    stopMeter();
    for (const track of stream.getTracks()) track.stop();
  };
  try {
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 24_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.start();
    return {
      stop: () =>
        new Promise((resolve) => {
          recorder.onstop = () => {
            release();
            resolve(new Blob(chunks, { type: recorder.mimeType.split(';')[0] }));
          };
          recorder.stop();
        }),
      cancel: () => {
        if (recorder.state !== 'inactive') recorder.stop();
        release();
      },
    };
  } catch {
    release();
    throw new VoiceError('failed');
  }
}

/**
 * Some in-app browsers never answer the request at all, so waiting must end. It has to be long, though:
 * the time also covers someone slowly reading the phone's permission question.
 */
function openMicrophone(): Promise<MediaStream> {
  return new Promise((resolve, reject) => {
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      reject(new Error('timeout'));
    }, OPEN_TIMEOUT);
    navigator.mediaDevices.getUserMedia({ audio: true }).then(
      (stream) => {
        clearTimeout(timer);
        if (expired) for (const track of stream.getTracks()) track.stop();
        else resolve(stream);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

function meter(stream: MediaStream, onLevel: (level: number) => void): () => void {
  try {
    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    analyser.fftSize = 512;
    audio.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const timer = setInterval(() => {
      analyser.getByteTimeDomainData(data);
      const peak = data.reduce((max, v) => Math.max(max, Math.abs(v - 128)), 0);
      onLevel(Math.min(1, peak / 64));
    }, 80);
    return () => {
      clearInterval(timer);
      void audio.close();
    };
  } catch {
    return () => {};
  }
}
