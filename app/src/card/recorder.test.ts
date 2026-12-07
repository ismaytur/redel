import { afterEach, describe, expect, it, vi } from "vitest";
import { browserRecorder } from "./recorder.ts";

function fakeMicrophone() {
  const stop = vi.fn();
  const getUserMedia = vi.fn(() => Promise.resolve({ getTracks: () => [{ stop }] }));
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  return { stop, getUserMedia };
}

class FakeMediaRecorder extends EventTarget {
  mimeType = "audio/mp4";
  state = "inactive";
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    const data = Object.assign(new Event("dataavailable"), { data: new Blob(["sound"]) });
    this.dispatchEvent(data);
    this.dispatchEvent(new Event("stop"));
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the browser recorder", () => {
  it("gives the recording in the browser's own format and releases the microphone", async () => {
    const microphone = fakeMicrophone();
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    const take = await browserRecorder.start();
    expect(microphone.stop).not.toHaveBeenCalled();
    const blob = await take.stop();
    expect(blob.type).toBe("audio/mp4");
    expect(blob.size).toBe(5);
    expect(microphone.stop).toHaveBeenCalled();
  });

  it("still gives the recording when the recorder had stopped by itself", async () => {
    const microphone = fakeMicrophone();
    let made: FakeMediaRecorder | undefined;
    vi.stubGlobal(
      "MediaRecorder",
      class extends FakeMediaRecorder {
        override start() {
          super.start();
          // eslint-disable-next-line @typescript-eslint/no-this-alias
          made = this;
        }
      },
    );
    const take = await browserRecorder.start();
    made?.stop();
    expect((await take.stop()).size).toBe(5);
    expect(microphone.stop).toHaveBeenCalled();
  });

  it("releases the microphone when a take is cancelled", async () => {
    const microphone = fakeMicrophone();
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    (await browserRecorder.start()).cancel();
    expect(microphone.stop).toHaveBeenCalled();
  });

  it("releases the microphone when recording cannot start", async () => {
    const microphone = fakeMicrophone();
    vi.stubGlobal("MediaRecorder", function () {
      throw new Error("no");
    });
    await expect(browserRecorder.start()).rejects.toThrow("no");
    expect(microphone.stop).toHaveBeenCalled();
  });

  it("says it cannot record where there is no microphone access", async () => {
    vi.stubGlobal("navigator", {});
    await expect(browserRecorder.start()).rejects.toMatchObject({ name: "NotSupportedError" });
  });
});
