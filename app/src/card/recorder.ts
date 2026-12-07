/** A recording under way. Both ways out release the microphone. */
export interface Take {
  stop(): Promise<Blob>;
  cancel(): void;
}

export interface Recorder {
  start(): Promise<Take>;
}

/** The browser's microphone, in whatever format it records (MP4 or WebM), which it can also play. */
export const browserRecorder: Recorder = {
  async start() {
    // Missing outside https and localhost, and in browsers too old to record.
    if (!("mediaDevices" in navigator) || typeof MediaRecorder === "undefined") {
      throw new DOMException("Recording is not available", "NotSupportedError");
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const release = () => {
      for (const track of stream.getTracks()) track.stop();
    };
    try {
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.addEventListener("dataavailable", (event) => {
        chunks.push(event.data);
      });
      recorder.start();
      return {
        stop: () =>
          new Promise<Blob>((resolve, reject) => {
            const finish = () => {
              release();
              resolve(new Blob(chunks, { type: recorder.mimeType }));
            };
            // It stops by itself when the device is lost; its stop event is then long gone.
            if (recorder.state === "inactive") {
              finish();
              return;
            }
            recorder.addEventListener("stop", finish);
            try {
              recorder.stop();
            } catch (error) {
              release();
              reject(error instanceof Error ? error : new Error("The recording would not stop"));
            }
          }),
        cancel: () => {
          if (recorder.state !== "inactive") recorder.stop();
          release();
        },
      };
    } catch (error) {
      release();
      throw error;
    }
  },
};
